---
title: "Running it, and when not to"
description: "What happens at 03:00 when the container restarts, and whether you should use Kathikon at all."
date: 2026-12-26
tags:
  - Kathikon
  - Elixir
  - OTP
  - Mnesia
  - job queues
  - operations
  - Oban
draft: false
authors:
  - Thanos Vassilakis
series: kathikon
---

Before anyone adopts a queue, someone asks the question that matters more than any feature table: what happens at 03:00 when the container restarts? This last article answers it for Kathikon, and then answers the question underneath it, which is whether you should use Kathikon at all.

I will use one real assessment as the test case. It looked at a Phoenix application that processes uploaded media and rebuilds a search index, runs Oban today, and asked what it would take to replace Oban with Kathikon. The application stays unnamed. The conclusion was "do not replace Oban yet". I will show how that conclusion was reached, what has changed since, and what still stands.

## Step 1: Understand the problem and set the scope

Two questions, and they are different.

**How do you run Kathikon?** Where the data lives, how you deploy, back up and watch it, and what breaks.

**Should you?** Compared with Oban, free and paid, for your workload.

Constraints from the assessment, which I think are typical:

- A Docker deployment with persistent volumes for some data and none for the release directory.
- Queues like `default: 10`, `search: 4`, `media: 5`.
- A uniqueness rule on the media worker: 60 seconds, by args.
- Mix tasks and `eval` commands that enqueue from a one-off process.
- A job dashboard in the admin area.
- Cron wanted soon, for a media sweep and a sitemap.
- Oban 2.22 on the free `Basic` engine. No Pro.

That last line matters for the comparison. The application uses only the free tier. So the question is not "Kathikon versus Oban Pro". It is "Kathikon versus free Oban".

## Step 2: High-level design: the decision

```mermaid
flowchart TD
  Q1{"Need workflows, global or rate limits,\nqueue partitioning, or batches?"}
  Q1 -->|yes| Q2{"Willing to pay for Oban Pro\nor build it?"}
  Q2 -->|pay| Pro[Oban Pro]
  Q2 -->|build| K0["Kathikon does not have these yet.\nNeither does free Oban."]
  Q1 -->|no| Q3{"Already run Postgres\nand want enqueue in your transaction?"}
  Q3 -->|yes| Oban[Free Oban]
  Q3 -->|no| Q4{"BEAM cluster, stable node names,\nsmall active job count, can hand-recover?"}
  Q4 -->|yes| Kath[Evaluate Kathikon]
  Q4 -->|no| Oban
```

Read it as a filter, not as advice. Free Oban reaches most boxes first.

## Step 3: Design deep dive

### What running Kathikon takes

**Give Mnesia a home.** Under `mnesia_copies: :auto`, a release with the default node name `nonode@nohost` keeps jobs in RAM. A restart loses queued and scheduled jobs. To persist you need a stable node name, `mnesia_copies: :disc` (or `:auto` on a named node), and a Mnesia directory on a persistent volume, set before the application starts. If you leave the directory alone, Mnesia writes into the release directory, which a container replacement discards. Mnesia's own `dir` setting controls that. I have to be honest that our docs do not describe it yet. I found no page that does. That is a documentation gap, and it is the first thing a Docker user hits.

**One BEAM per store.** A second BEAM, such as `bin/app eval`, a mix task, or a one-off script, cannot open the same Mnesia tables while the first node is running. A separate node has its own store. So a command that enqueues from a one-off process either fails or enqueues into a store nothing reads. With Postgres this problem does not exist, because the store is a server. This is the largest practical difference between the two, and the assessment found it affected two real mix tasks. The remedy today is to enqueue through the running node, over Erlang distribution. `Kathikon.Dashboard` has a whitelisted RPC facade for remote operations and `mix kathikon.ops` provides a CLI. For general enqueue from a script, I would call that a workaround, not a feature.

**Deploys.** With Oban, jobs live in Postgres and survive a deploy. With Kathikon on Mnesia, jobs live on one node's volume. During a rolling deploy, two nodes could briefly run the same job, and there is no lease to prevent it (article 5). The options today are a single node with a short downtime during deploys, or draining queues before replacement. The queue-pause API helps with the latter.

**Backups.** Mnesia supports `:mnesia.backup/2`. Your existing database backup does not include it. Plan a separate step, and test the restore. The operations guide also says to back up before schema changes.

**Capacity.** Claims scan the table (article 3). The docs call fewer than 100,000 active jobs comfortable. Keep the retention period short, because finished jobs are scanned too.

**Health.** The operations guide has a minimal check: Mnesia running, promoter process alive, pruner alive. Telemetry covers job lifecycle events. Export them, because Mnesia is not your audit trail.

**Stuck jobs.** A job on a dead node stays `:running`. You find it with `Kathikon.all()` or the CLI and move it by hand.

### Where Kathikon sits against free Oban

Everything about Oban below was checked on 2026-11-26.

| Need | Free Oban | Kathikon v0.5.0 (local, unreleased) |
|------|-----------|--------------------------------|
| Reliable jobs, retries, priorities | Yes | Yes |
| Scheduled jobs | Yes | Yes |
| Cron | Static crontab | Runtime-editable, minimal parser, no catch-up |
| Uniqueness | Yes, documented as prone to races "in some circumstances" | Yes, atomic in one transaction; different defaults |
| Bulk insert | `Oban.insert_all` | `insert_many` with chunking |
| Bulk unique insert | No, Pro only | Yes |
| Rescue after node death | Yes (`Oban.Lifeline`) | No |
| Pruning | Yes | Yes |
| Dashboard | Oban Web, free since Web v2.11 | LiveDashboard page, CLI |
| Storage | Postgres (also MySQL, SQLite) | Mnesia only |
| Enqueue in your DB transaction | Yes | No |
| One-off scripts can enqueue | Yes | Not directly |
| Stable API | Yes | Pre-1.0 |
| Workflows, batches, global limits, rate limits, partitioning | Pro | Not built (batches: a different design) |

Two corrections to the story I would have told a year ago. Oban Web is free now, so "the dashboard costs money" is out of date, and the assessment that prompted this article lists the dashboard as something Kathikon would replace, not something Oban charges for. And the assessment says our README has no cron API. Cron has shipped since v0.2.0. The README does not say so. That is our documentation failure, and a reader reasonably concluded a feature did not exist.

### What the assessment concluded, and what has changed

The assessment compared three options. Keep Oban: recommended. Replace now: not recommended. Wait for the Ecto backend and coordination, then reassess: reasonable. Its reasons were the ones above: Mnesia directory and volumes, RAM by default, the second-BEAM problem, rolling deploys, backups, dashboard, and pre-1.0 stability. It also listed uniqueness and cron as missing.

Since it was written:

- **Uniqueness shipped** in v0.5.0, with the divergences from article 7. A port would need to rewrite `keys` and `fields` as one `criteria:` function and check the defaults.
- **Cron was already there**, undocumented in the README.
- **Not changed:** no Ecto backend, no lifeline, no coordination, Mnesia only, pre-1.0.

So two of the gaps closed or were never real, and the structural ones remain. I think the conclusion stands. The assessment's own open question is the one I would ask first: what is the reason for the change? If it is "we want Postgres out of job storage", Kathikon's Ecto backend, when it exists, would put it right back. If it is the dashboard, Oban Web is free. If it is cost, free Oban costs nothing and the question becomes which Pro feature you need.

### When Kathikon is a reasonable choice today

- You are learning how a job queue works. The code is small and the series explains it.
- You run Livebook or a single-node embedded application and can tolerate RAM-only or hand recovery.
- You run a BEAM cluster with stable node names, a small active job count, and you do not want another service.
- You need unique bulk inserts and do not want to pay for them, with the caveat that it is a young implementation.

### When it is not

- You need jobs to survive node loss without a human.
- You need your enqueue to be in the same transaction as your business write.
- You enqueue from one-off processes.
- You need workflows, rate limits or global concurrency now.
- You cannot accept an API that may change before 1.0.

Do not take that list as a verdict on Oban Pro either. If your answer to the first question in the decision tree is "yes, workflows", pay the $1,620 a year or build it. It is a fair price for a licensed product and the pricing page is clear about what the free one lacks.

## Step 4: Wrap up

The series in one table:

| Article | The design problem | What Kathikon does | Where it is weaker |
|---------|--------------------|--------------------|--------------------|
| 1 | What a queue promises | State machine, at-least-once | No rate limits or workflows |
| 2 | Where jobs live | Mnesia, five tables | RAM by default, one backend |
| 3 | Claiming | One serializable transaction | O(n) scan, no index |
| 4 | Time | UTC, batch promotion, cron | No catch-up, minimal cron |
| 5 | Node death | Retries, backoff, dead state | No lifeline |
| 6 | Volume | Chunked bulk insert | Claim path still scans |
| 7 | Duplicates | Fingerprint index, one transaction | Different from Oban; one node |
| 8 | Testing | Pause, pin, isolate | Quiet bugs remain |
| 9 | Operating | Disc, volume, drain | Second BEAM, no lease |

If I had one week, I would spend it in this order: the claim index, the lifeline, renaming `keys`, a Mnesia directory guide, and then the Ecto backend. Nothing on that list is rate limiting.

## Reference materials

1. Oban pricing, checked 2026-11-26: <https://oban.pro/pricing>
2. Oban feature pages, checked 2026-11-26: <https://oban.pro/pro>
3. Oban Web is open source: <https://oban.pro/articles/oss-web-and-new-oban>
4. Oban unique jobs guide: <https://oban.hexdocs.pm/unique_jobs.html>
5. Kathikon operations guide: `docs/phase-1-operations.md`
6. Kathikon storage and embedding guide: `docs/guides/storage-and-embedding.md`
7. Replacement assessment for one Phoenix application (private): referenced, not quoted
