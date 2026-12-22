---
title: "Testing a queue: the bugs CI found"
description: "A queue claims jobs while your test is still inspecting them. The bugs that followed, from CI."
date: 2026-12-22
tags:
  - Kathikon
  - Elixir
  - OTP
  - Mnesia
  - job queues
  - testing
  - CI
draft: false
authors:
  - Thanos Vassilakis
series: kathikon
---

A queue has a background process whose job is to take things away from you. The moment a test inserts a job, a dispatcher starts racing to claim and run it. You wanted to inspect that job. It is already gone, completed, and the assertion you wrote is about a state that no longer exists.

This article is a list of the real bugs our CI found, in the order the git history records them, and what each one taught us about testing a system whose workers never sleep. Every incident here comes from a commit message, and I give the hash so you can read the original.

## Step 1: Understand the problem and set the scope

What is hard to test about a job queue?

- **Background actors.** Dispatchers poll every 200 ms. The promoter ticks every second. Both run while your test runs.
- **Shared global state.** Mnesia is a singleton per VM. Tables, schema and node name are shared by every test.
- **Time.** Backoff, scheduling and periods are all measured against the clock.
- **Process lifecycle.** Supervisors restart what tests stop.
- **Distribution.** Some behaviour only exists on a named node, which changes the VM.

What we need from tests:

- Fast and deterministic. A flaky queue test is worse than none, because it trains you to ignore red.
- A way to hold the background actors still while you look at a job.
- Tests that run on a runner with no special setup.

Non-goals: testing Mnesia itself, or proving distributed correctness.

## Step 2: High-level design

Our test strategy fits in four rules, and we learned each one from a failure.

1. **Pause the queue before you insert, unless the test is about running.** Paused queues stop claiming and leave everything else alone.
2. **Treat the VM as shared and fragile.** Anything that renames the node, stops Mnesia or kills a supervised process must put things back.
3. **Pin the environment in config.** If a default changes with the environment, the test environment must choose.
4. **Assert on durable facts, not on a state you hope will still be true.**

Here are the bugs.

## Step 3: Design deep dive

### Incident 1: the config nobody imported (Phase 1)

The Phase 1 article records the first one. A test for priority ordering failed: low-priority jobs ran before high-priority ones. The cause was `config/test.exs` not being imported, so the `:priority` queue dispatcher started with the default concurrency of 10 instead of 1. Jobs ran in parallel, which hid the ordering the test was checking.

Lesson: when a test asserts order, concurrency has to be one, and you have to check the config is actually loaded. The fix was `import_config "#{config_env()}.exs"`.

### Incident 2: stopping a dispatcher does not stop it

Stopping a dispatcher GenServer does not stop it permanently under a `DynamicSupervisor`, because the supervisor restarts it. Tests that need a fresh dispatcher have to call `DynamicSupervisor.terminate_child/2`, which tells the supervisor not to bring it back. The Phase 1 article records this.

Lesson: in a supervised system, "stop" is a request, and the supervisor may decline.

### Incident 3: the batch tests that passed locally (`407d78f`, 2026-06-23)

Child jobs inserted by `Batch.start` could be claimed by the running dispatcher before tests called `Storage.claim_job/2`, causing intermittent `{:error, :not_claimable}` failures on Elixir 1.19 and 1.20. The commit message says it plainly: "Pause default queue in batch tests to avoid dispatcher races."

Lesson: this is rule 1. The tests that fail intermittently are the ones where your own code races your assertion. The fix is not a `Process.sleep`. It is to remove the actor.

### Incident 4: no epmd on the runner (`322f691`, 2026-06-24)

A test needed a distributed node, to exercise the RPC error path in the dashboard. Its setup called `Node.start/1`, and on the CI runner that raised a `CaseClauseError`, because Erlang distribution was not available: there was no `epmd` daemon. The fix was to start `epmd -daemon` in the workflow and to start distribution only in the one test that needed it. That commit also fixed a second error: `Node.set_cookie/1` returns `true`, not `:ok`, and the code matched on `:ok`.

Lesson: tests that need distribution need the runner to provide it. And a return value you assume is a return value you have not checked.

### Incident 5: the dispatcher that beat the report (`bfdd4b8`, 2026-09-23)

On Elixir 1.19 with OTP 28, `Kathikon.ReportTest` failed because the dispatcher claimed the available job before `Report.job_counts/0` ran. `counts[:available]` was `nil` instead of `1`. The test now pauses `:default` before inserting the job and resumes it afterwards.

Same lesson as incident 3, in a different file. It happened twice because the first fix was local to the failing test. A shared helper that inserts with the queue paused would have fixed both. We did not write one.

### Incident 6: the promoter that killed its neighbours (`47db483`, 2026-09-23)

This is the one I would call a production bug that a test exposed.

On Elixir 1.19 the scheduler promoter called `table_exists?/1` while Mnesia was stopped. `:mnesia.system_info(:tables)` then exits, with `{:aborted, {:no_exists, {:schema, :tables}}}` or `{:aborted, {:node_not_running, ...}}`. The promoter crashed on every 50 ms tick, and the supervisor took `Kathikon.Queue` and `Kathikon.QueueControl` down with it. Later tests failed because those processes were gone.

The commit explains the effect: a failure in a background tick, which should have been logged and skipped, restarted a supervision subtree and made a neighbour disappear.

The fix: `table_exists?/1` now returns `false` unless Mnesia is running and the schema can be read, and a tick during `:mnesia.stop()` no longer kills the process. A new test stops Mnesia and expects `promote_scheduled/1` to return 0.

Lesson: any process that polls shared infrastructure has to survive the infrastructure disappearing. Inference: the same failure would hit a real deployment during a Mnesia restart or a schema operation. I have not seen it there, and I have not looked for it.

### Incident 7: the dashboard test and the job that finished first (`ce59a67`, 2026-09-23)

A coverage job failed because the live dispatcher finished the job before the dashboard test could cancel it. The commit message adds a useful observation: waiting for `:cancelled` would not help, since a completed `SuccessWorker` job stays `:completed`. `cancel_jobs/0` only cancels jobs still scheduled, available, retryable or claimed. In the failing run the job had been claimed and completed on `:default` before the cancel, so the fetch saw `:completed`.

The fix was rule 1 again: pause `:default`, insert a new available job, cancel that one.

### Incident 8: the VM that changed its mind (`93b3c4f` and `f4a94c2`, 2026-09-23)

These two commits are the most instructive, because they are the same root cause surfacing in different tests.

The RPC test calls `Node.start/1`. That renames the VM from `nonode@nohost` to a real node name. Two things followed.

First, the scheduler kept running against the old node. On OTP 27, the promoter never handled `:tick`, so scheduled and deferred jobs never became available. On OTP 28, `:sys.suspend/1` timed out on the stuck process in a test about `clear_jobs!`.

Second, and this is what ties the incident to article 2: Kathikon's `mnesia_copies: :auto` setting picks RAM on `nonode@nohost` and disc on any other node. After the rename, the automatic copy mode switched from RAM to disc and reloaded the tables. The CI log showed that reload failing with a missing ETS table, `:kathikon_batches`. The `:integration` dispatcher stayed stuck in that load, while `start_queue/1` still reported success because the old process was alive. Six integration tests timed out because nothing claimed their jobs.

The fix has two parts: tests now pin `mnesia_copies: :ram` in `config/test.exs`, so a distributed RPC node does not rebuild the schema as disc; and integration tests resume their queues and replace the `:integration` dispatcher before inserting.

In plain terms: the `:auto` default, the one I called a footgun in article 2, bit our own test suite, and it was a footgun for the same reason. It makes the environment decide, and the environment changed in the middle of a test.

Lesson: rule 3. If a default depends on the environment, the test environment must set it explicitly.

### The latest chapter: stop renaming the VM

The RPC test sits behind three of these commits (`322f691`, `93b3c4f`, `f4a94c2`). It has since been rewritten. The badrpc case no longer starts a distributed node. It calls the dashboard's RPC wrapper against the local node with an argument that makes the remote call fail, and gets the same `{:badrpc, ...}` error path with no renaming and no `epmd`. The test went from "needs a daemon and rewrites the VM" to "needs nothing".

Lesson: the cheapest fix for a test that needs special infrastructure is often to test the code path, not the infrastructure.

### A new test for v0.5.0

For uniqueness, the claim "two concurrent inserts coalesce" needs a concurrent test, not a sequential one. The suite now has one that runs 50 concurrent inserts of the same args against a paused queue and asserts one job. It uses rule 1, and it passed in five of five local runs. Passing locally five times is evidence about a development machine. CI will have a different opinion, and I will listen.

## Step 4: Wrap up

What the history tells us:

- Three of the eight incidents (3, 5 and 7) are the dispatcher racing the assertion. The shared fix, pause the queue before inserting, was applied test by test instead of once.
- One incident (the promoter crash) was a production-shaped bug found by a test.
- One root cause (`Node.start/1` plus `:auto`) produced two commits and six timeouts.
- The suite runs across several Elixir and OTP versions in CI, and several of these bugs appeared on one version first. The matrix earned its keep.

What I would still do: write a single test helper that creates a paused-queue fixture, and use it everywhere. I would also add a supervised-restart test for each background ticker, since incident 6 showed what an unprotected tick can do to its neighbours.

Where this series has been weaker: article 4 listed daylight-saving behaviour I have not tested. This article is a reminder of what untested time and state assumptions cost. The bugs here were the ones that failed loudly. The quiet ones are in the articles where I wrote "I have not tested".

## Reference materials

1. Commits, in `git log` of the Kathikon repository: `407d78f`, `322f691`, `bfdd4b8`, `47db483`, `ce59a67`, `93b3c4f`, `f4a94c2`
2. Phase 1 article, "What we learned": `docs/phase-1-blog.md`
3. Test configuration: `config/test.exs`
4. Uniqueness tests: `test/kathikon/uniqueness_test.exs`
5. CI workflow: `.github/workflows/ci.yml`
