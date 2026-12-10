---
title: "Ingesting a million jobs"
description: "Why a loop of single inserts stops working at a million jobs, and what bulk insertion changes."
date: 2026-12-07
tags:
  - Kathikon
  - Elixir
  - OTP
  - Mnesia
  - job queues
  - bulk insert
  - performance
draft: false
authors:
  - Thanos Vassilakis
series: kathikon
---

A crawler finds a page, the page has two hundred links, and each link is a job. Five thousand pages later you have a million jobs and a loop that calls insert a million times. Every insert is a transaction, and every transaction is a trip to storage. The queue was fine at ten jobs a second. It is not fine at this.

This article is about the write path: how Kathikon inserts many jobs at once, what it measured, what it chose to leave out and why, and what a million jobs do to the part of the system that is not the write path. The last point is the uncomfortable one, so it is in the title.

## Step 1: Understand the problem and set the scope

Two different bulk problems hide under one word.

1. **Independent jobs.** A list of unrelated jobs to enqueue fast: send these 50,000 emails.
2. **A fan-out with a join.** A parent job spawns children, and something should run when all children finish: crawl these pages, then merge the results.

Requirements:

- Insert many jobs with far less overhead per job than one-at-a-time.
- Do not hold one giant transaction open.
- Report partial success honestly: which committed, which failed, at what index.
- Do not force the caller to build a million-element list before starting, for the fan-out case.
- Keep the audit trail's behaviour explicit, since bulk changes it.

Non-goals: ingestion across nodes, and streaming insert from an external source.

## Step 2: High-level design

```mermaid
flowchart LR
  Specs["specs: {worker, args, opts}"] --> Build[build + validate]
  Build --> Chunk["chunks of 500"]
  Chunk -->|"one Mnesia transaction per chunk"| Store[(jobs table)]
  Store --> Result["%{inserted, ids, errors}"]
```

`Kathikon.insert_many/2` takes an enumerable of specs, builds and validates each into a job, splits them into chunks (500 by default), and hands each chunk to a storage callback, `insert_jobs/2`. In Mnesia, one transaction covers one chunk. A multi-million enqueue is thousands of short transactions, not one long one.

Each distinct queue is started once for the whole call. The result is a map:

```elixir
{:ok, %{inserted: 2, ids: [...], errors: []}}
```

`errors` holds `{index, reason}` pairs indexed into the input. `on_error` defaults to `:continue`. With `:abort`, the current chunk rolls back and the call stops. Chunks that already committed stay written. That is partial success, and the API says so out loud instead of pretending the whole thing was atomic.

## Step 3: Design deep dive

### What the numbers say

The repo carries a benchmark script and a table in `docs/guides/bulk-enqueue.md`. These are single runs on one development machine, not guarantees. The queue is paused during the run, so nothing claims while the writes are timed.

RAM copies:

| Jobs | `insert/3` per job | `insert_many/2`, default | `insert_many/2` with history | Speedup |
|------|--------------------|--------------------------|------------------------------|---------|
| 1,000 | 49.3 ms, 20,282/s | 18.9 ms, 53,048/s | 28.6 ms, 35,018/s | 2.6x |
| 5,000 | 258.4 ms, 19,349/s | 96.8 ms, 51,647/s | 148.4 ms, 33,698/s | 2.7x |

On `disc_copies`, single inserts ran about 17,000 to 18,000 a second and bulk about 40,000 to 58,000, a speedup from 2.3x to 3.2x in one run, and higher in a second run. A transaction on a disc-backed table waits for the log, and that is the cost that batching amortises.

Read the third column carefully, because it explains where the speedup comes from. Two things differ between `insert/3` and default `insert_many/2`: one transaction per chunk instead of per job, and no `:inserted` history row per job. Turn history back on and bulk drops from about 51,647 to about 33,698 a second at 5,000 jobs. So at that size, batching alone is worth about 1.7x (19,349 to 33,698) and dropping the history write is worth another factor of about 1.5. Do not read "2.7x" as "Mnesia batching is 2.7x better". It is a bundle of two decisions.

### Why bulk skips the history row by default

`insert/3` writes an `:inserted` history event for every job. `insert_many/2` does not. The job record already has `inserted_at` and its state, so the event adds an audit row without adding information. Pass `history: true` and you get it back. Later events, such as claim and completion, still write history on both paths.

This is a real inconsistency, and I would rather state it than hide it: the audit trail differs by how a job was inserted. If you filter history for `:inserted` events to count enqueues, jobs from `insert_many` will not be there. I chose the speed and documented the difference. A backend without bulk support falls back to `insert/1` and does write the row, because that is what single insert does.

Telemetry follows the same rule. One `[:kathikon, :job, :inserted_many]` event fires per chunk with a count. Per-job `[:kathikon, :job, :inserted]` events are off unless you ask for `telemetry: :per_job`.

### The question we did not answer: dirty writes

Mnesia offers dirty operations that skip transactions. They are faster. They also skip locking, isolation, and rollback. For a queue whose point is "never silently lose a job", that trade needs evidence, and we have none: we did not benchmark dirty writes. I would not be surprised if they were quicker. I would be more surprised if the saving justified losing the ability to roll back a chunk, but that is a guess, labelled as one. The first thing I would try is a larger chunk size, which is a one-line config change.

### The fan-out with a join: open, append, close

A crawler should not build one list of every link. The batch API has three calls:

```elixir
{:ok, batch} = Kathikon.Batch.open(parent.id, on_complete: {MyApp.ReduceWorker, %{}})
{:ok, _}     = Kathikon.Batch.append(batch.batch_id, link_specs, chunk_size: 500)
:ok          = Kathikon.Batch.close(batch.batch_id)
```

`open/2` writes the batch as `:loading` and leaves the parent `:running`. `append/2` can be called many times, once per page of links. `close/1` moves the parent to `:waiting_for_children` and seals the expected count. The reduce job waits until the finished children equal that sealed count. An `append/2` after `close/1` returns `{:error, :closed}`.

The reason for three calls is a race. If the batch were sealed at creation, children discovered later could not be added. If it had no seal, the reduce job could not know it was finished, and "all current children are done" would fire too early whenever the crawler lagged behind its workers. `close/1` is the moment the crawler says "that was all of it".

If an append chunk fails, the parent stays `:running` and the batch stays `:loading`. Children already written keep their batch and still count. You append the failed slice again, or you close and accept what landed.

`Batch.start/3` is open, one append, close, for small cases. A crawler that hands it millions of specs still builds that list in memory first, which is the case the three-call form exists to avoid.

### Uniqueness in bulk, and a comparison

In v0.5.0, `insert_many/2` applies uniqueness. A spec that matches an existing job coalesces to the existing id, or reports an error, depending on `on_conflict`. Within a chunk, the duplicate check and the insert share one transaction, so two identical specs in the same call collapse to one job. Article 7 explains how.

Now Oban, with its own words, checked 2026-11-26. The free `Oban.insert_all` accepts a list of changesets in one call. Its documentation has a section on unique jobs and batching, and it says: "Only the Smart Engine in Oban Pro supports bulk unique jobs, automatic insert batching, and minimizes parameters sent over the wire. With the basic engine, you must use `insert/3` to insert unique jobs one at a time."

That sentence is the free-versus-paid line for this article. Plain bulk insert is free. Unique bulk insert and automatic batching are not. Pro's pricing page lists "Bulk Operations" as a Pro feature.

I will be careful about what I claim. I have not benchmarked Kathikon against Oban, so I make no speed claim in either direction. My claim is smaller and checkable: Kathikon v0.5.0 has unique inserts in bulk and Oban's free engine, by its own documentation, does not. What Kathikon lacks is the surrounding system, which is the rest of the series.

### What a million jobs do to the rest of the system

Here is why I named the article after the number.

At about 50,000 jobs a second, which is one sample, a million jobs is roughly 20 seconds of writing. The write path is fine. Then the dispatcher polls. Article 3 showed that a claim reads and decodes every job in the table, then filters. With a million `:available` jobs, each poll walks a million rows. The docs state it plainly: "Claiming available jobs still scans the jobs table. Millions of concurrent available jobs stress that claim path. Fewer than 100k active jobs is the comfortable range."

So the honest answer to "can it ingest a million jobs" is yes, and it will then claim them slowly. Ingestion is the part I solved first because it was the part I could measure. The claim index is the part that matters more.

## Step 4: Wrap up

What works: chunked bulk insert with partial-success reporting, a measured speedup on one machine, explicit history and telemetry defaults, a three-call fan-out with a seal, and unique inserts in bulk as of v0.5.0.

What does not: the history difference between paths, no evidence on dirty writes, a claim path that scans, and no comparison with Oban beyond reading its docs.

The lesson I would pass on is to measure the whole path before you celebrate a part of it. A queue that ingests faster than it can claim has moved the bottleneck, not removed it.

## Reference materials

1. Kathikon bulk enqueue guide with benchmark tables and the "What this does not scale" section: `docs/guides/bulk-enqueue.md`
2. Benchmark script: `examples/benchmark_bulk_enqueue.exs`
3. Oban `insert_all/2`, section "Unique Jobs and Batching", checked 2026-11-26: <https://oban.hexdocs.pm/Oban.html>
4. Oban pricing, "Bulk Operations", checked 2026-11-26: <https://oban.pro/pricing>
5. Kathikon code: `lib/kathikon/insert_many.ex`, `lib/kathikon/batch.ex`, `lib/kathikon/storage/mnesia.ex` (`insert_jobs/2`)
