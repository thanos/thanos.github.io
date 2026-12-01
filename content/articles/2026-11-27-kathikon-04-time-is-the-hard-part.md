---
title: "Time is the hard part"
description: "Deferred jobs, recurring schedules and retry clocks are three different problems, and cron covers only one."
date: 2026-11-27
tags:
  - Kathikon
  - Elixir
  - OTP
  - Mnesia
  - job queues
  - cron
  - time
draft: false
authors:
  - Thanos Vassilakis
series: kathikon
---

Run this at nine o'clock. Run this every day at midnight. Retry this in an hour. Three requests that sound alike, and three different problems: one deferred job, one recurring rule, and one retry clock. A queue that treats them as one thing will be wrong at least twice a year, usually on a Sunday in March or October.

This article covers how Kathikon represents time, how a scheduled job becomes runnable, how cron works and what it does not do, and where the free-versus-paid line runs through scheduling in Oban.

## Step 1: Understand the problem and set the scope

Three kinds of time:

1. **A delay.** "In 3,600 seconds." Duration-based. Time zones do not matter.
2. **A wall-clock moment.** "25 December at 09:00." Meaningful only with a zone.
3. **A rule.** "Every day at midnight." A rule has no single instant. It produces instants.

Requirements:

- A scheduled job never runs early.
- A job that becomes due runs soon after, in priority order among peers.
- Timestamps are stored unambiguously.
- A recurring rule survives restarts and can be changed without one.
- Clock changes (daylight saving) do not silently duplicate or drop work, or at least fail loudly.

Non-goals: sub-second precision, calendar systems other than Gregorian, and per-schedule time zones.

## Step 2: High-level design

```mermaid
flowchart LR
  Insert["insert(schedule_in / schedule_at)"] --> Sched[(state: scheduled)]
  Promoter["Promoter tick (1 s)"] -->|"one transaction: scheduled → available"| Sched
  Sched --> Avail[(state: available)]
  Cron["Cron registrations (Mnesia)"] --> Tick["BuiltIn.Tick (1 s)"]
  Tick -->|"match minute → insert"| Avail
  Avail --> Disp[Dispatcher claim]
```

All timestamps are stored in UTC. A job inserted with `schedule_in: 3600` or `schedule_at:` starts in `:scheduled`. A `Promoter` process wakes every `scheduler_interval` (default 1,000 ms) and runs `promote_scheduled/1`. That function turns every due `:scheduled` job into `:available` and returns how many it moved.

A separate tick evaluates cron registrations. When a registered expression matches the current minute, it inserts an ordinary job through `Kathikon.insert/3`. From then on the job is like any other.

## Step 3: Design deep dive

### Promotion has to be one transaction

This was an early bug, and the Phase 1 article describes it: if you promote due jobs one at a time, a low-priority job promoted first can be claimed and run before its high-priority sibling has been promoted. Both were due at the same moment. Only the promotion order made one run first.

The fix is that `promote_scheduled/1` finds all due jobs and promotes them in a single Mnesia transaction:

```elixir
transaction(fn ->
  all_jobs()
  |> Enum.filter(&scheduled_due?(&1, now))
  |> Enum.map(&promote_job!(&1, now))
  |> length()
end)
```

A dispatcher cannot see half the batch. Priority then does what it says. The scheduling guide's example is a VIP digest at priority 10 and a standard one at priority 1, both due in 60 seconds: after one promotion transaction, both are claimable, and the VIP runs first.

The price is that promotion also scans the whole table, like the claim. Same remedy, same status: planned.

### Wall-clock time and zones

`schedule_at` accepts either a UTC `DateTime` or a `NaiveDateTime`. A naive value is read as wall-clock time in the zone you configured, then converted to UTC. If the zone is `America/New_York` and you pass `~N[2026-12-25 09:00:00]`, you get 14:00 UTC. Without a configured zone the default is UTC.

Daylight saving gives wall-clock times two failure shapes. The code deals with them differently:

- **A time that happens twice** (clocks go back). The code takes the first of the two moments. That is a choice, and a test pins it ("resolves ambiguous fall-back times").
- **A time that never happens** (clocks go forward). The code returns `{:error, :ambiguous_local_time}`, which `Kathikon.insert/3` wraps as `{:error, {:invalid_schedule_at, :ambiguous_local_time}}`. I will admit the atom is badly named. The condition is a gap, not an ambiguity, and the name should change before 1.0. The behaviour is the right one: refuse, loudly, instead of guessing.

A past `schedule_at` inserts the job as `:available` immediately.

You also need `config :elixir, :time_zone_database, Tzdata.TimeZoneDatabase` for any zone other than UTC. That is an Elixir requirement, not ours, but it is a place people forget.

### Cron

`Kathikon.Cron.insert/3` registers a recurring job. The registration, which holds the worker, args, queue, expression and a `last_fired_at`, is written to the `:kathikon_schedules` table. You can update the expression, worker, args and queue at runtime with `Kathikon.Cron.update/2`, and cancel with `cancel/1`. Updating the expression resets `last_fired_at`.

Every second, the tick loads all registrations and asks, for each one: does the expression match the current local minute, and was it last fired in an earlier minute? If both are true it inserts a job and writes the new `last_fired_at`.

Notice what this does not do.

- **No catch-up.** It only checks whether the current minute matches. If the node is down at midnight and comes back at 00:05, the midnight run is not enqueued. Whether that is acceptable depends on the job. A nightly report probably cares. A cache warm-up does not. I read this from the code, and I have not written a test that pins it.
- **Minimal parser.** Five fields: minute, hour, day of month, month, day of week, plus the presets `@hourly`, `@daily`, `@midnight`, `@weekly`, `@monthly`, `@yearly` and `@annually`. No ranges and no lists. No per-schedule zone. The docs say to use the Quantum adapter if you need more.
- **Daylight-saving edges, by inference.** Matching runs on local wall-clock time. On the night clocks go back, the same local minute occurs twice, and from reading the code I would expect a second firing, because the comparison of the last fired minute with the current one works on instants. On the night clocks go forward, an expression set for a minute that does not exist should never match. I have not tested either, so treat both as unverified until the test exists. This is the first test I would write.
- **Durable, as far as the table is.** Registrations live in Mnesia. On a RAM table, which is the default on an unnamed node (article 2), they vanish on restart. "Persisted" is a property of your `mnesia_copies` setting, not of cron.

### Where Oban draws the line

Checked 2026-11-26 against Oban's feature pages.

Free Oban has cron scheduling from a static crontab: you write the schedule in config, and it runs. That covers a lot of real applications. The paid version adds Pro Cron, described as "Insert, update, delete, and pause scheduled jobs at runtime with cluster-wide coordination, timezones, and scheduling guarantees", plus inline cron and persisted queues.

Place Kathikon on that map honestly. Our cron registrations are runtime-editable and live in the storage layer, which looks like the paid feature. But we have none of the "cluster-wide coordination" or "scheduling guarantees" the paid description promises: a single node ticks, there is no catch-up, and the parser is minimal. I would not claim a match. What we have is a building block with the right shape.

## Step 4: Wrap up

What works: UTC storage, one-transaction promotion that respects priority, clear zone handling for delayed and wall-clock jobs, runtime-editable cron, and an explicit error for a time that does not exist.

What does not: no catch-up after downtime, a minimal five-field parser, unverified daylight-saving behaviour in cron, a scan on every promotion, and registrations that vanish on a RAM table. And the error name that says ambiguous when it means gap.

Time bugs stay hidden until the clock changes. Nobody tests them until they have hurt. We have not been hurt yet, which is a different thing from being right.

## Reference materials

1. Oban feature pages, checked 2026-11-26: <https://oban.pro/pro>
2. Oban v2.24.2 API docs: <https://oban.hexdocs.pm/Oban.html>
3. Kathikon scheduling guide: `docs/guides/scheduling.md`
4. Kathikon code: `lib/kathikon/scheduler/promoter.ex`, `lib/kathikon/scheduler/built_in.ex`, `lib/kathikon/cron/expression.ex`, `lib/kathikon/timezone.ex`
5. The priority race: `docs/phase-1-blog.md`, section "Scheduler batch promotion"
