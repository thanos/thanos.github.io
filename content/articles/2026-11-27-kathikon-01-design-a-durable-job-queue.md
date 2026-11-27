---
title: "Design a durable job queue"
description: "Scope a durable job queue before choosing tools: what \"later\" promises, and where Oban fits."
date: 2026-11-27
tags:
  - Kathikon
  - Elixir
  - OTP
  - Mnesia
  - job queues
  - design
  - Oban
draft: false
authors:
  - Thanos Vassilakis
series: kathikon
---

Somewhere in every web application there is a request that takes too long, and somebody says "do it later". That sentence is the whole requirement document for a job queue, and it hides a promise: later means eventually, and eventually means the work is not lost when the server restarts at 03:00.

This is the first of nine articles on how and why we built Kathikon, a BEAM-native durable job queue on Mnesia and OTP. I will walk through the design the way you would at a whiteboard: scope it, sketch it, dig into the parts that hurt, and say what is left over. I will also be direct about Oban, the library most Elixir teams already run. It is good software. Some of how it is sold deserves a closer look, and article 1 is where I do it, because the rest of the series assumes you have seen the map.

The brief I wrote for Kathikon opens with a sentence I still stand behind: it is not an Oban clone.

## Step 1: Understand the problem and set the scope

### What is a job?

A job is a record that says: run this worker, with these arguments, at this time, and keep trying until it succeeds or we give up. The rest is bookkeeping.

The framing that shaped Kathikon came from the original design brief: a queue is an obligation ledger, not a message broker. When your code calls `Kathikon.insert/3` it is saying "I owe the system this unit of work", and the system owes you one of four outcomes: completed, retried, cancelled, or discarded. What must never happen is silent loss, a job that vanishes without a recorded terminal state.

That one sentence rules out a lot of designs. A fire-and-forget `Task.start` fails it. A GenServer holding a list in memory fails it. Both are fine for work you can afford to lose.

### Functional requirements

- Insert a job and get a durable identity back.
- Run jobs in named queues with a per-queue concurrency limit.
- Retry failures with backoff, up to a limit.
- Schedule a job for later, and recurring jobs by cron.
- Cancel a job that has not started.
- Make duplicates optional to suppress (uniqueness).
- Show what happened to a job (history, telemetry).

### Non-functional requirements

- No lost jobs across a process crash. Across a node loss, we will get to that and it is where Kathikon is honest about its gaps.
- At-least-once execution. Exactly-once is not on offer from any queue that talks to the outside world, so workers must be idempotent.
- Operationally boring: the fewer moving parts to run, the better.
- Visible: you can ask why a job is where it is.

### Non-goals (for now)

Rate limiting, workflows and DAGs, dynamic queues, and a stable 1.0 API. They are on the roadmap. They are not in the code. I will keep repeating that, because the repository description on GitHub currently lists "rate limiting" among its features, and it should not.

### Back-of-the-envelope estimate

Take a modest application: one million jobs a day.

- Average rate: 1,000,000 / 86,400 is about 11.6 jobs a second.
- Peak, at ten times the average: about 116 a second.
- Retention: the default `retention_period` is seven days. If every job finishes and nothing is pruned earlier, that is seven million finished rows sitting in the table.

Now compare with what a single node can insert. The benchmark in the repo's bulk-enqueue guide, one sample on a development machine, put one `Kathikon.insert/3` per job at about 20,000 a second on a RAM table. The insert rate is not the constraint. The retention number is. Every finished job you keep is a row the claim path still has to walk past (article 3), and in a RAM table it is memory you pay for. I will not quote bytes per job because we have not measured it.

The lesson I take from this estimate is that a queue is dominated by what you keep, not by what you accept.

## What is free and what is paid in Oban?

Before the design, the landscape. If you are choosing between building a queue and adopting one, you need to know where the free product ends.

Everything below was checked on 2026-11-26 against the sources listed at the end of the article. Check again before you rely on it, because pricing pages move.

### The price

Oban Pro costs $150 a month, or $1,620 if you pay yearly. It is licensed per application, and the pricing page defines an application as "a system that shares one production database". Nodes are unlimited. There is no free trial and no discount for open source projects.

### The line

Free, as in Apache-2.0 library:

- reliable jobs, retries, priorities, snoozing, cancellation
- local concurrency limits (per node, per queue)
- cron scheduling from a static crontab
- unique jobs on Elixir
- pruning, rescuing of orphaned jobs, the Reindexer
- queue pause, resume and scaling, which "reset on restart"
- a plain `Oban.insert_all`
- the Oban Web dashboard, since Oban Web v2.11 in January 2025

Paid:

- global concurrency limits, rate limiting, queue partitioning
- workflows, cascades and sub-workflows
- batches, chains, chunks, backfills
- bulk operations: automatic insert batching and bulk unique inserts
- encrypted and structured args, recorded output, hooks, deadlines, signals
- runtime cron and persisted queues
- the paid pruner with archiving, and the paid lifeline that repairs workflows

Two features split by language. Unique jobs are open source on Elixir and "included in Pro" on Python. Decorators are Pro on Elixir and open source on Python.

If you have been told "Oban is free", that is accurate for the first list and misleading for anyone who needs the second.

### Where the docs blur it

I want to be careful here, because the lazy version of this section would say the docs hide it. They do not. The Oban v2.24.2 landing page has a section headed "Oban Pro" that calls it "a licensed package" and lists the Smart Engine, Workflows, Batches, Dynamic Plugins and Decorator. The pricing page spells out "No Durable Workflows" in the open source column. That is clear.

The blur is in the older documentation, and it is a matter of one marker. The free documentation host keeps every old version. The Workflow page in the Oban 2.11.0 docs (and 2.10.1, and 2.7.0) opens with a star and one line: "This worker is available through Oban.Pro". Batch and Chunk pages carry the same star. Then the page goes on to teach you the feature for several screens, and its example ends in the free `Oban.insert_all()`. That last part I checked in the 2.11.0 text.

Two caveats, so I do not oversell this. The current free docs no longer host a Workflow page: I asked for it on 2026-11-26 and got a 404, because the current page lives in the Pro package's own documentation (Oban Pro v1.8.6). So the blur is mostly in the versions people land on from a search engine. And my reading of what it does to a reader is inference: you can follow a whole workflow example, see only free calls at the bottom, and find out about the licence when the module fails to compile.

One more small trap. The free module that rescues orphaned jobs is `Oban.Lifeline`, headed "Rescuing". The paid one is `Oban.Pro.Lifeline`, headed "Pro Lifeline". Same word, different tier. Kathikon also has a `Kathikon.Lifeline`, which is a stub whose `start_link/1` returns `{:error, :not_implemented}`. We are in no position to complain about naming.

### Why this matters for the series

It tells you what to compare. When article 6 argues about bulk insertion I compare Kathikon with the free `Oban.insert_all`, because a "faster than Oban" claim against a paid feature is a different claim from one against the free one. When article 7 covers uniqueness I quote the free docs, because that is what you get by default.

## Step 2: High-level design

```mermaid
flowchart LR
  App[Application] -->|insert| API[Kathikon facade]
  API -->|write| Store[(Storage: Mnesia)]
  Promoter[Promoter tick] -->|scheduled to available| Store
  Disp[Dispatcher per queue] -->|claim + start| Store
  Disp --> W[Worker.perform/1]
  W -->|result| Disp
  Disp -->|complete / retry / discard| Store
  Pruner[Pruner tick] -->|delete old terminal jobs| Store
```

There are four kinds of process, and each does one thing.

- The **facade** (`Kathikon`) validates, builds a `Kathikon.Job` and hands it to storage. It does not run anything.
- A **dispatcher** exists per queue. It wakes every 200 ms by default, asks storage to claim as many jobs as it has free slots, and runs each in a task.
- The **promoter** wakes every second and moves due `:scheduled` jobs to `:available`.
- The **pruner** deletes terminal jobs older than the retention period.

Storage sits behind a behaviour, `Kathikon.Storage`, with Mnesia as the only implementation today. That seam exists so the queue logic does not know where bytes go. It is also where a SQL backend would plug in later, which is planned and not built.

The job's life is a state machine, and the state machine is the design. Here is the transition table from the code:

```
scheduled   -> available, cancelled
available   -> claimed, cancelled
claimed     -> running, cancelled
running     -> completed, retryable, failed, waiting_for_children, discarded, scheduled
retryable   -> scheduled, available, claimed
waiting_for_children -> completed, failed
failed      -> dead, discarded
completed, discarded, cancelled, dead -> (terminal)
```

Any other transition returns `{:error, {:invalid_transition, from, to}}`. That is the obligation ledger enforced in one place.

## Step 3: Design deep dive

### Durability is a promise about storage, not about the queue

A queue is exactly as durable as the thing it writes to. Kathikon's Mnesia tables can be RAM copies or `disc_copies`, and the `:auto` default picks RAM on an unnamed node (`nonode@nohost`) and disc on a named one. If you run `iex -S mix` without a node name, your jobs do not survive a restart. That is documented, and it is also the first thing a newcomer trips on. Article 2 is about it.

### At-least-once is a decision, not an accident

Between "the worker finished" and "storage says completed" there is a gap. If the node dies inside it, the job runs again. Every queue has this gap. The honest options are to run twice or to lose work, and we chose run twice. The consequence is yours: write workers that tolerate a repeat. Uniqueness (article 7) reduces duplicate inserts. It does nothing about duplicate runs.

### The part we have not built

A job that was running on a node that then died stays `:running`. Nothing returns it to the queue. Free Oban has a rescuer for this. Kathikon does not, and article 5 explains the lease design we plan and the reasons it is harder than "reset after N minutes".

## Step 4: Wrap up

What we have: an explicit state machine, atomic claims, retries with backoff, scheduling and cron, bulk insert, optional uniqueness, history and telemetry, all on Mnesia with no database to provision.

What we do not have: rate limits, workflows, dynamic queues, a lifeline, a backend other than Mnesia, and a stable API. The claim path scans the table, so fewer than about 100,000 active jobs is the range we document as comfortable.

The series goes in the order a queue breaks. Storage, then claiming, then time, then failure, then volume, then duplicates, then testing, then operations. The last article answers the question you are probably already asking: should you replace Oban with this? Today, no, and I will say why with the evidence.

## Reference materials

1. Kathikon Phase 1 article: `docs/phase-1-blog.md`
2. Oban pricing, checked 2026-11-26: <https://oban.pro/pricing>
3. Oban Pro features, checked 2026-11-26: <https://oban.pro/pro>
4. Oban v2.24.2 API docs, checked 2026-11-26: <https://oban.hexdocs.pm/Oban.html>
5. Oban Web becoming open source: <https://oban.pro/articles/oss-web-and-new-oban>
6. Kathikon bulk enqueue guide with the benchmark sample: `docs/guides/bulk-enqueue.md`
