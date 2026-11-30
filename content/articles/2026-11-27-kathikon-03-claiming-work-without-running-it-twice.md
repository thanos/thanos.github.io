---
title: "Claiming work without running it twice"
description: "How Kathikon claims a job on Mnesia so one worker takes it, what that costs, and how it differs from Oban."
date: 2026-11-27
tags:
  - Kathikon
  - Elixir
  - OTP
  - Mnesia
  - job queues
  - concurrency
  - Mnesia
  - Oban
draft: false
authors:
  - Thanos Vassilakis
series: kathikon
---

Every job queue has one operation that has to be right: a worker takes a job, and nobody else does. Get that wrong and you send two welcome emails, charge two cards, or process a payment file twice. This article is about that operation, how Kathikon does it on Mnesia, what it costs, and how it differs from what Oban does on Postgres.

## Step 1: Understand the problem and set the scope

Two parties want the same job: two dispatchers on one node, or dispatchers on two nodes. The queue has to hand it to exactly one, atomically, and record who has it.

Requirements:

- **Mutual exclusion.** A job is claimed by at most one claimant.
- **Ordering.** Higher priority first, then oldest first.
- **Bounded concurrency.** A queue configured for 10 never runs 11.
- **Visibility.** The job records who claimed it and when.
- **Progress.** A claim takes a job that is due and nothing else: not a `:scheduled` job that has not arrived, not a terminal one.

Non-goals for now: fairness across tenants, rate limits, and recovery when the claimant dies. The last one is article 5.

## Step 2: High-level design

```mermaid
sequenceDiagram
  participant D as Dispatcher (queue :default)
  participant S as Storage (Mnesia transaction)
  participant W as Worker task
  D->>D: poll tick (200 ms)
  D->>D: slots = concurrency - running
  D->>S: claim_and_start_available_jobs(queue, slots, claimant)
  S-->>D: [running jobs]
  D->>W: Task.async(perform)
  W-->>D: job_finished(result)
  D->>S: complete / retry / discard
```

One dispatcher GenServer runs per queue. On each poll it computes how many slots are free, and if there are any it asks storage to claim and start up to that many jobs in one call. Each claimed job runs in a `Task`. When the task finishes, the dispatcher persists the result.

The claim itself is a single Mnesia transaction. Mnesia gives us serializable transactions, so two concurrent claim transactions cannot both write the same job from `:available` to `:claimed`. One of them is restarted and will see the new state.

That is the whole mutual-exclusion story, and it is short because Mnesia does the hard part.

## Step 3: Design deep dive

### The claim, line by line

This is the actual transaction body:

```elixir
transaction(fn ->
  all_jobs()
  |> Enum.filter(fn job -> job.queue == queue and Job.claimable?(job, now) end)
  |> sort_claimable()
  |> Enum.take(limit)
  |> Enum.map(fn job ->
    claimed = write_claimed_job(job.id, job, claimant, now)
    start_claimed_job!(claimed, claimant, now)
  end)
end)
```

And what it relies on:

- `Job.claimable?/2` is true when the state is `:available` or `:retryable`, `available_at` is set, and it is not in the future.
- `sort_claimable/1` orders by `{-priority, available_at}`. Higher priority number first, then earlier availability.
- Claim and start happen in the same transaction. The doc comment on `claim_and_start_available_jobs/3` gives the reason: callers should never observe a stranded `:claimed` state.

The claimant is a small map: node name, the dispatcher's pid, the claim time, and a dispatcher id. It is stored on the job. That is how you answer "who has this job".

### The cost: an O(n) scan with a decode on every row

Read the first line of that transaction again: `all_jobs()`. Article 2 showed the layout. The jobs table has two columns, id and a serialized payload. So `all_jobs/0` does a `select` over every row and decodes every payload with `binary_to_term`. Then it filters in Elixir.

That means a claim costs time proportional to every job in the table, including completed jobs awaiting pruning, on every poll, for every queue. The docs say it plainly: claim is O(n), and fewer than 100,000 active jobs is the comfortable range. The cure is not clever. It is to store queue and state in indexable columns and claim from an index. That is planned, and not done.

There is a second-order cost I have not measured. A full-table select inside a Mnesia transaction may take a broad read lock, in which case a long claim scan for one queue could delay a claim for another. That is speculation until someone puts a number on it.

### How Oban does the same thing

This section is from Oban's own source, `Oban.Engines.Basic.fetch_jobs/3`, as of version 2.24.1.

Oban claims with one SQL statement: a subquery selects the ids of `available` jobs in the queue, ordered by priority, scheduled time and id, limited to the free demand, with `FOR UPDATE SKIP LOCKED`. An `UPDATE` joins on that subquery, sets the state to executing, bumps the attempt counter, and returns the rows. The statement is wrapped in a transaction. A comment in the source explains the subquery is a CTE on purpose, as an optimization fence, because the Postgres planner can otherwise generate a plan that updates more rows than the limit.

Two points are worth taking from it.

First, `SKIP LOCKED` is the answer to contention. Two nodes claiming from the same queue do not wait for each other. Each takes the rows the other has not locked. Kathikon's transaction retries instead of skipping. On one node that is fine. Across many dispatchers on a replicated table I would expect retries to cost more, but we have not run that experiment.

Second, an index on `(state, queue, priority, scheduled_at)` is what lets Postgres avoid scanning finished jobs. We do not have an equivalent yet. This is the real gap, and the one I would fix first.

One difference to be aware of if you move code between the two: Oban orders ascending on priority, so a lower number runs first. Kathikon runs a higher number first. The VIP digest example in our docs depends on that.

### Polling, and what it costs

A Kathikon dispatcher polls every 200 ms by default. A job inserted just after a poll waits up to 200 ms to start. That is a latency floor you can lower with `poll_interval`, at the price of more scans.

Oban's queues fetch after a short `dispatch_cooldown`, which defaults to 5 ms. The troubleshooting guide spells out what that means: "every fetch is a database query and a busy queue may fetch up to 200 times per second". A cooldown of 50 ms cuts fetch queries by roughly ten times, and jobs then start about one cooldown after insertion. Separately, behind a transaction-mode pooler the notifier stops working, and if no workaround applies, job staging falls back to local polling, with each queue polling on its own.

So the two systems make opposite default bets. Ours polls on a 200 ms timer and pays in start latency. Theirs fetches within milliseconds and pays in queries. Both are configurable, and both are documented.

### Concurrency and the dispatcher

The dispatcher never runs more than `concurrency` jobs at once, because it only asks for `concurrency - running` slots. Running tasks are tracked by reference and removed on completion or `:DOWN`.

Pausing a queue stops claims and leaves running jobs alone. The dispatcher checks a `QueueControl` flag on each tick.

A worker that raises or throws is caught and turned into an `{:error, ...}` result, so a crash in a worker does not take the dispatcher down. A hard kill of the whole node is a different matter, and nothing in the claim protects against it.

### The state machine is the other half of safety

Claim moves a job `:available -> :claimed -> :running`. Completion moves it to a terminal state. The state machine rejects anything else with `{:error, {:invalid_transition, from, to}}`, so a stale writer cannot move a completed job back to running. Completing a job that is still `:available` returns `{:error, {:invalid_state, :available}}` instead of quietly succeeding.

## Step 4: Wrap up

What works: claims are atomic because Mnesia transactions are serializable, priority and age ordering are honoured, concurrency is bounded per queue, and claimed jobs record their owner.

What does not: the claim scans and decodes every job, so cost grows with table size. There is no index. I expect cross-queue lock contention but have not measured it. Poll latency is up to 200 ms. And a claim says nothing about what happens when the claimant disappears.

If I had to rank the work, I would put the claim index before any feature on the roadmap. Rate limiting is more fun to write. It is also pointless if the thing it limits gets slower every time you add a completed job.

## Reference materials

1. `Oban.Engines.Basic.fetch_jobs/3`, v2.24.1: <https://hex.pm/packages/oban/2.24.1/files/lib/oban/engines/basic.ex> (checked 2026-11-26)
2. A reader's walk-through of the same code: <https://sublimecoding.com/blog/oban-source-code-read> (secondary)
3. Oban troubleshooting, dispatch cooldown: <https://oban.hexdocs.pm/troubleshooting.html>
4. Kathikon claim code: `lib/kathikon/storage/mnesia.ex` (`claim_and_start_available_jobs/3`), `lib/kathikon/dispatcher.ex`
5. Kathikon state machine: `lib/kathikon/job/state_machine.ex`
6. Operational limits: `docs/phase-1-operations.md`
