---
title: "Where do the jobs live?"
description: "What Postgres and Mnesia each give a job queue, and what each one charges for it."
date: 2026-11-29
tags:
  - Kathikon
  - Elixir
  - OTP
  - Mnesia
  - job queues
  - Postgres
  - Mnesia
draft: false
authors:
  - Thanos Vassilakis
series: kathikon
---

A job queue is a table with opinions. Which table, in which database, decides most of what you will be paged for later. This article is about that choice: what Postgres gives a queue and what it charges, what Mnesia gives and what it charges, and the three layout decisions in Kathikon's Mnesia tables that I would revisit.

## Step 1: Understand the problem and set the scope

The question is narrow. Given a queue that must not lose jobs, where do job records live, and what does the storage have to be good at?

A job queue's storage has an odd workload. Writes are constant and small. Each job is written once on insert and again at every state change: claim, start, finish. Reads are mostly "give me the next claimable job in queue X". Rows are short-lived: they are hot for seconds, then finished and kept only for audit. That is a churn workload, and databases built for long-lived data pay for churn in ways that show up late.

The requirements:

- A claim is atomic. Two dispatchers never get the same job.
- A crash of the application process does not lose jobs.
- Enqueuing can happen in the same transaction as your business data, if you want that.
- Finished jobs can be removed cheaply.

The last two pull in opposite directions, and the first article's estimate says why: what you keep is what hurts.

## Step 2: High-level design

There are four common homes for a queue.

| Home | Durability comes from | Notable property |
|------|----------------------|------------------|
| Your application's SQL database (Oban) | The database's write-ahead log | Enqueue can share a transaction with your data |
| Redis (the Sidekiq family) | Redis persistence settings | Fast; durability depends on how you configure it |
| A managed queue (SQS and similar) | The provider | No database to run; you do not control semantics |
| The BEAM's own database (Mnesia) | Mnesia's table copies | No separate service; runs inside your release |

The first and last rows are the interesting comparison for an Elixir team.

Kathikon chose the last row, and the brief for it said why in one line: operational simplicity for teams already running distributed Erlang. If you already deploy a release, a queue that lives inside it has nothing extra to provision, back up, or secure.

The price is that Mnesia is not a product most people operate daily. I will spend the second half of this article on that price.

## Step 3: Design deep dive

### What Postgres charges a queue

I will quote Oban's own docs where I can, because the library's authors describe these costs better than its critics do.

**Connections.** Oban's scaling guide advises giving Oban its own database pool, separate from your web traffic, and notes that finishing a job takes a connection to acknowledge it. The shape of the problem is easy to see: a queue and a web app that share one pool compete for the same connections, and a burst of jobs can starve requests, or the reverse. A production write-up from perun.au covers the same ground from experience (secondary source).

**Bloat.** Rows that are inserted, updated several times, then deleted leave dead tuples. The scaling guide recommends per-table autovacuum settings for the jobs table, and Oban ships a Reindexer plugin to rebuild its indexes on a schedule. Both exist because the problem is real. A talk at ElixirConf EU 2026, reported through a daily.dev summary, described a company with around 90 percent index bloat in production. That is one company, relayed second hand, so treat it as a data point and not a rate. There is also a long forum thread about bloat on the `oban_producers` table. And a general Hacker News discussion about Postgres-as-a-queue, on a thread about DBOS, makes similar points, but it is not about Oban specifically and I would not cite it as such.

**Notifications behind poolers.** Oban uses Postgres LISTEN/NOTIFY for things like triggering job execution, scaling queues and cancelling jobs. The troubleshooting guide says a transaction-mode pooler such as PgBouncer or Supavisor disables all LISTEN/NOTIFY activity. It lists three ways out: the `PG` notifier (which uses distributed Erlang, and which the guide says does not trigger job insertion events), session pooling, or a dedicated repo that bypasses the pooler. If none of those work, job staging switches to local polling mode and each queue polls the database on its own.

Separately, the same guide describes the fetch rate. Queues fetch after a `dispatch_cooldown` that defaults to 5 ms, and "every fetch is a database query and a busy queue may fetch up to 200 times per second". Raising the cooldown to 50 ms cuts fetch queries by roughly ten times, at the price of starting jobs about one cooldown later. Both are documented, configurable, and worth knowing before you point a pooler at your queue database.

None of this makes Postgres a bad home for a queue. It makes it a home with housekeeping. Oban gives you the tools for it, and some tools are free.

### What Mnesia charges a queue

Now the same audit of our own choice.

**Layout.** Kathikon creates five tables, through two small helpers:

```elixir
create_table(@jobs, [:id, :payload])
create_table(@history, [:id, :job_id, :payload])
create_table(@batches, [:batch_id, :payload])
create_table(@schedules, [:id, :payload])
create_bag_table(@unique, [:fingerprint, :job_id])
```

The four main tables are `ordered_set`. The uniqueness table is a `bag`, which allows more than one job id per fingerprint.

**Serialization.** Look at the jobs table: `[:id, :payload]`. The whole job, state and queue included, is one `:erlang.term_to_binary/1` blob in the payload column. That is quick to write and keeps the record format flexible. The cost is in the read path. The table's only attributes are the id and that opaque payload, so there is nothing for Mnesia to index on queue or state. It cannot answer "which jobs in queue X are available" without the payload decoded. Our `all_jobs/0` selects every payload and decodes each one. I will come back to that in article 3, because it is the reason the claim scan is O(n) with a decode on every row.

Decoding uses `binary_to_term(binary, [:safe])`, so a corrupted or hostile binary cannot create new atoms.

**Copies.** Each table is `ram_copies` or `disc_copies`. `disc_copies` keeps the table in memory and writes a log to disk. That is not `disc_only_copies`. The default `mnesia_copies: :auto` chooses RAM on `nonode@nohost` and on Livebook nodes, and disc on other named nodes.

This is the sharpest edge in the project. Start `iex -S mix` with no node name and you have a perfectly working queue whose jobs vanish when the shell closes. The docs say so. It is still a footgun, and the default exists because it makes the first run work with zero setup, which is a trade I made on purpose and would make again, with louder docs.

**Growth.** Tables are in memory. A queue that keeps seven days of finished jobs, as ours does by default, holds them in RAM. The pruner deletes terminal jobs older than `retention_period` once a minute. Lower the retention if volume is high.

**Backups, upgrades, and the second BEAM.** Mnesia supports `:mnesia.backup/2`. Rolling upgrades need schema compatibility. A second BEAM instance, for example a one-off `mix run` script started against the same data directory, cannot share the Mnesia tables while the first node is running. (A remote shell attached to the running node is a different thing and works as you would expect.) Article 9 returns to this because it shapes how you operate the thing.

### What you can and cannot do transactionally

In a SQL queue you can enqueue inside the same transaction as your business row. If the transaction rolls back, the job never existed. That is a real design advantage, and it is most of what the "your database is your queue" argument is worth.

Kathikon cannot do that. A Mnesia write is not part of your Ecto transaction. If you insert a user row and then enqueue a welcome email, a crash between the two means the user exists without the email. The workarounds are the ordinary ones: enqueue after commit and make the work discoverable by a sweep, or make the worker idempotent and enqueue before. We plan an Ecto backend for v0.6.0, and I expect it to solve this for teams that want it. It is not built.

### Measured throughput of the write path

One sample from the bulk-enqueue guide, on a development machine: about 20,282 jobs a second with one `insert/3` per job on a RAM table, and about 53,048 a second for default `insert_many/2` at 1,000 jobs. On `disc_copies`, single inserts ran 17,000 to 18,000 a second and bulk 40,000 to 58,000. These are single runs, not a guarantee. They tell you the write path has room; they do not tell you how Kathikon compares with Postgres, because we have not run that comparison, and I will not imply one.

## Step 4: Wrap up

Choose storage by what you can operate at 03:00.

- Postgres is the right default if you already run it and want enqueue in your transaction. You will own pool sizing, vacuum, index health and pooler compatibility. Oban's free tier gives you the Reindexer and the guidance.
- Mnesia is worth considering if you run a BEAM cluster, you do not want another service, and your job volume sits inside the limits we document.

Where Kathikon is weaker, in one place: Mnesia is the only backend; `:auto` means RAM on an unnamed node; the whole job is one blob, so claims decode every job; the second BEAM cannot share the tables; and enqueue cannot join your Ecto transaction.

The honest summary of this article is that we traded Postgres's housekeeping for Mnesia's unfamiliarity. We think the trade is right for some teams. We do not think it is free.

## Reference materials

1. Oban scaling guide, pools, autovacuum, Reindexer: <https://oban.hexdocs.pm/scaling.html> (checked 2026-11-26)
2. Oban troubleshooting, notifier and poolers, dispatch cooldown: <https://oban.hexdocs.pm/troubleshooting.html> (checked 2026-11-26)
3. Production commentary on Oban (secondary): <https://perun.au/insights/oban-production/>
4. Index bloat incident, ElixirConf EU 2026 talk via a daily.dev summary (secondary, one company)
5. Elixir Forum thread on `oban_producers` bloat (community report)
6. Hacker News thread on DBOS and Postgres queues (general, not Oban specific)
7. Kathikon storage notes and bulk benchmark: `docs/storage.md`, `docs/guides/bulk-enqueue.md`
