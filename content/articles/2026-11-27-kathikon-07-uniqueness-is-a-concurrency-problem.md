---
title: "Uniqueness is a concurrency problem"
description: "Locks, constraints and fingerprints: how Kathikon's uniqueness differs from Oban's, and why it matters."
date: 2026-12-21
tags:
  - Kathikon
  - Elixir
  - OTP
  - Mnesia
  - job queues
  - uniqueness
  - concurrency
draft: false
authors:
  - Thanos Vassilakis
series: kathikon
---

<!-- HOLD: describes Kathikon v0.5.0. Do not publish until v0.5.0 is committed, tagged and released. -->

"Don't enqueue this twice." It sounds like a flag. It is a race. Two requests arrive within a millisecond of each other, both ask "is there already a job for this?", both hear "no", and both insert. The check and the insert are two steps, and anything that happens between two steps is somebody else's turn.

This article is about how Kathikon v0.5.0 closes that gap on one node, what it does not promise, how it differs from Oban's uniqueness in ways that will bite you if you migrate, and what Oban's own documentation says about its limits.

## Step 1: Understand the problem and set the scope

What uniqueness is, and is not. It acts at insert time. It stops duplicate jobs from being enqueued. It does not stop the same work running twice, because a job can be retried or rescued. Oban's guide is blunt about this too: uniqueness "has no bearing on whether jobs are executed concurrently."

Requirements:

- Two inserts with the same identity inside a time window produce one job.
- The check and the write are atomic. No gap for a second inserter.
- A job that gave up (failed or dead) should not block its retry. A job that completed should, inside the window, because the window exists to stop duplicate work.
- The caller can choose what a conflict means: give me the existing job, or tell me it was a duplicate.
- It works in bulk.

Non-goals: guarantees across nodes, and a duplicate check that spans different workers.

## Step 2: High-level design

```mermaid
flowchart TD
  Ins["insert(worker, args, unique: [...])"] --> Resolve["Unique.resolve: opts or worker default"]
  Resolve -->|unique: false| Plain[plain insert]
  Resolve --> Prep["prepare in the caller: criteria.(job), fingerprint = sha256({worker, term})"]
  Prep --> Tx{{"one Mnesia transaction"}}
  Tx --> Read["read :kathikon_unique[fingerprint]"]
  Read -->|"live job in an allowed state, inside period"| Conf[conflict]
  Read -->|none| Write["write job + write index row"]
  Conf -->|":coalesce"| Existing["return existing job"]
  Conf -->|":error"| Err["{:error, :unique}"]
```

Declare uniqueness on the worker, or on a single call:

```elixir
defmodule MyApp.MediaWorker do
  use Kathikon.Worker,
    unique: [period: 60, criteria: fn job -> job.args["media_id"] end]
end

Kathikon.insert(MyApp.MediaWorker, %{"media_id" => 42})
Kathikon.insert(MyApp.MediaWorker, %{"media_id" => 42}, unique: false)
```

`criteria:` is a function of the built job. Whatever it returns is what gets compared. If you leave it out, the default is the queue and the args. An insert-level `unique:` is merged over the worker's, key by key, so `unique: [period: 5]` keeps the worker's `criteria:` and only changes the period. `unique: false` turns it off for one call. Unknown keys, unknown states, `unique: true` and a missing `:period` raise `ArgumentError`.

The design has one table, `:kathikon_unique`, a bag mapping a fingerprint to a job id, with a secondary index on the job id. The fingerprint is a SHA-256 over the worker and the criteria result. The index row is written in the same transaction as the job. It is removed when the job is deleted, which the pruner does for old completed, cancelled and discarded jobs. Failed and dead jobs are never pruned, so their index rows are cleared separately once the job is older than the retention period.

## Step 3: Design deep dive

### Why the index exists

Without an index, the uniqueness check would be "scan all jobs for one that matches", which is the claim path's O(n) problem over again, now on every insert. A fingerprint turns it into a keyed read.

The fingerprint hashes `{worker, criteria result}`. The worker is always part of it, so two different workers returning the same value never collide. The value is encoded deterministically, so two equal maps built in a different order produce the same fingerprint.

### Where the atomicity comes from

The criteria function runs once, in the caller, before any transaction starts. Storage gets a finished fingerprint, not your code. Then the core is one transaction:

```elixir
transaction(fn ->
  case find_unique_conflict(unique) do
    {:conflict, existing} -> resolve_unique_conflict(existing, unique)
    :none                 -> write_unique_job!(job, unique)
  end
end)
```

`find_unique_conflict` reads the index rows for the fingerprint. For each row it reads the job it points at. A row is a conflict when the job's state is in the allowed list and its anchor time is within `period` seconds. The anchor is `inserted_at` by default, or `scheduled_at` if you ask for it. A row whose job no longer exists is deleted on the spot, which means the index heals itself if a job disappears by some other route. So is a row that points to a failed or dead job older than the retention period.

`resolve_unique_conflict` returns the existing job for `on_conflict: :coalesce`, the default, or aborts with `:unique` for `:error`.

Now, why two concurrent callers cannot both win. This part is reasoning, not proof: Mnesia transactions lock the records they touch. Two transactions that both read the index key and both try to write it cannot both proceed. Mnesia detects that and restarts one of them, and the restarted transaction sees the committed index row and takes the conflict branch. I am inferring this from how Mnesia transactions are documented to behave, not from reading its source.

What I can say from evidence: the test suite has a test that fires 50 concurrent inserts of the same args, with the queue paused so nothing is claimed in between, and asserts that exactly one job exists and every caller got the same id. It passed five runs out of five on the current code, on a development machine. That is one node, one machine, and five runs. It is an observation, not a guarantee.

### What counts as a conflict

By default, `states: :successful` means a job blocks a new insert while it is in flight (`:scheduled`, `:available`, `:claimed`, `:running`, `:retryable`, `:waiting_for_children`) or has `:completed`. A job that failed, went dead, was cancelled or was discarded does not block, so a retry can replace it.

I took this from Oban's intent, not its literal wording. Oban's docs define `:successful` as "jobs that aren't cancelled or discarded". In Oban, `discarded` is the state for a job that used up its attempts. Kathikon's nearest equivalents are `:failed` and `:dead`. If I had copied the literal definition, a dead job would swallow every retry for the rest of the window. That is a silent drop, because the caller gets `{:ok, dead_job}` back and nothing runs.

The surprise now runs the other way. A caller can get back a completed job and no new work is queued. Kathikon logs a warning when that happens, and `insert/3`, `schedule/3` and cron runs emit `[:kathikon, :job, :coalesced]` on every coalesce, so the case is visible. `insert_many` reports a `coalesced` count instead, and emits the per-job event only with `telemetry: :per_job`. It does not change the outcome, and callers who need the work to run again should check `job.state`.

### What the free Oban docs say

Checked 2026-11-26 against <https://oban.hexdocs.pm/unique_jobs.html>. I will quote the parts that matter.

- Oban's default `:states` is `:successful`, defined as "Jobs that aren't `cancelled` or `discarded`". The guide adds: "By default, `:successful` is used, which prevents duplicates even if the previous job has been completed."
- So an Oban job that completed 10 seconds ago still blocks a duplicate inside a 60-second window. Kathikon's does too, by default.
- The `:period` defaults to 60 seconds, though the docs say you "should always specify a period". Kathikon's `period` is required.
- `:fields` chooses what to compare, defaulting to `[:worker, :queue, :args]`.
- `:keys` is "a specific subset of the `:args` or `:meta`": you name entries inside the args map, for example `keys: [:url]`.

Now compare the two for someone moving a worker over:

| | Oban (free) | Kathikon v0.5.0 |
|---|---|---|
| Does a completed job block a duplicate in the window? | Yes, by default | Yes, by default |
| Does a job that gave up block? | No: `discarded` is excluded | No: `failed` and `dead` are excluded |
| `:period` default | 60 s | none; required |
| How the compared fields are chosen | `:fields` (job columns) and `:keys` (entries inside args or meta) | one `:criteria` function |
| Default comparison | worker, queue, args | worker, queue and args (through `criteria`) |
| Window measured from | `inserted_at` by default; `scheduled_at` optional | `inserted_at` by default; `scheduled_at` optional; `period: :infinity` |
| Bulk with uniqueness | Pro only (see below) | Yes, in `insert_many` |

The row to read twice is the one about what gets compared. Oban's `keys` means "an entry inside the args"; Kathikon's `criteria` is a function you write. A worker copied across looks almost the same and means something different. I have not tested what Oban does with a key that is missing, so I will not say. The migration notes in the worker guide map each Oban form to its Kathikon equivalent, and I would check each worker against them before porting.

The README and changelog no longer call this an "Oban-compatible subset". That phrase promised more than the code delivers: the default states intent is the same, the option names are not, and the fingerprint semantics are not.

I had first called the naming collision a defect. The fix was to remove `keys` altogether rather than rename it. One `criteria` function now replaces both Oban's `keys` and its `fields`, so the collision is gone and nothing new needed a name.

### What Oban says about its guarantees

The same page, under "Unique Guarantees":

> Oban strives for uniqueness of jobs through transactional locks and database queries. Uniqueness does not rely on unique constraints in the database, which leaves it prone to race conditions in some circumstances.

And the next line: "Pro's Smart Engine does rely on unique constraints and provides strong uniqueness guarantees."

I want to be fair about what this is. It is the library documenting its own limit, which is to its credit. It is also another place where the free-versus-paid line runs through correctness, not only features. The free engine is documented as prone to races in some circumstances. The paid engine uses unique constraints. Whether you hit those circumstances depends on your insert pattern and your traffic.

There are GitHub issues about uniqueness behaviour (#1087, #1093 in the Oban repository). They are community reports, and I am not going to characterise them from memory. Read them before you decide.

The bulk case is stated in the `Oban.insert_all` documentation: "Only the Smart Engine in Oban Pro supports bulk unique jobs, automatic insert batching... With the basic engine, you must use `insert/3` to insert unique jobs one at a time." Kathikon applies uniqueness inside `insert_many`: each spec is checked in the chunk's transaction, so identical specs in one call collapse to one job. The return value has a `coalesced` count next to `inserted` (which includes them), so callers can tell how many specs matched an existing job. Per-spec detail is in the `:coalesced` telemetry events with `telemetry: :per_job`. That is a real difference between the two as documented.

### Where Kathikon's uniqueness is weaker

- **One node.** The atomicity is a single Mnesia transaction. On a replicated table across nodes, the same locking applies in principle, but we have not tested it and we do not claim it.
- **Only unique inserts are indexed.** If one caller inserts without `unique` and another with it, the index has no row for the first, so the second will not see it. One-off scheduled jobs now go through the same check as `insert/3`, so the worker default applies to them too. `rerun/2` and `retry_dead/2` skip uniqueness unless you pass `unique:`, so rerunning a job always creates a new one. A storage backend without `insert_unique/2` returns `{:error, :unique_not_supported}` instead of quietly inserting a duplicate.
- **Failed and dead jobs are kept until someone deletes them.** The pruner removes completed, cancelled and discarded jobs after the retention period. It does not remove failed or dead jobs, so their job rows stay. Their index rows are cleared after the retention period, by the pruner on each tick and by any insert that reads them. If `states:` includes `:failed` or `:dead` and `period` is longer than the retention period, those jobs stop blocking at the retention period.
- **A coalesced caller can get a completed job back.** Covered above. The warning and the telemetry make it visible; they do not change it.

What I fixed from the first draft of this article: clearing the index used to scan the bag table on every delete. It is now an indexed read on the job id, and the bag table has that index added in place for existing tables. The window used to run only from `inserted_at`. It can now run from `scheduled_at`, and `period: :infinity` is available for a conflict that should last as long as the job is live.

## Step 4: Wrap up

What works: uniqueness checked and written atomically in one transaction, with the criteria computed once before it. A keyed index for inserts and an indexed read for deletes. Oban-style default states, worker-level defaults with per-call overrides, coalesce or error on conflict, bulk support with a coalesced count, and a concurrency test that passed 50 callers at once on one node, five runs out of five.

What does not: a multi-node claim, failed and dead jobs kept until deleted (though their index rows expire), and a coalesced caller that can receive a completed job back, which is a choice we made to match Oban rather than a defect.

The Oban docs' own sentence is a good place to end. A queue can strive for uniqueness through locks and queries and be right most of the time, or it can make the database refuse the second row. We made the transaction do it, which only works as far as the transaction reaches.

## Reference materials

1. Oban unique jobs guide (states, period, fields, keys, guarantees), checked 2026-11-26: <https://oban.hexdocs.pm/unique_jobs.html>
2. Oban `insert_all/2`, "Unique Jobs and Batching", checked 2026-11-26: <https://oban.hexdocs.pm/Oban.html>
3. Oban issues on uniqueness (community reports): <https://github.com/sorentwo/oban/issues/1087>, <https://github.com/sorentwo/oban/issues/1093>
4. Kathikon uniqueness code: `lib/kathikon/unique.ex`, `lib/kathikon/storage/mnesia.ex` (`insert_unique/2`, `ensure_unique_job_id_index/0`, `clear_unique_index/1`), `lib/kathikon/pruner.ex`
5. Kathikon tests: `test/kathikon/uniqueness_test.exs`
6. Kathikon worker guide, uniqueness section: `docs/guides/workers.md`
