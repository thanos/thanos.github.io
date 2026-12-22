---
title: "When the node dies"
description: "A job on a dead node still says running. How rescue works, and what Kathikon does not have yet."
date: 2026-12-05
tags:
  - Kathikon
  - Elixir
  - OTP
  - Mnesia
  - job queues
  - failure handling
  - OTP
draft: false
authors:
  - Thanos Vassilakis
series: kathikon
---

A worker raises an exception, and the queue handles it. That part is easy and every queue does it. The harder case is a worker that does not raise, because the machine it was running on stopped existing. Nobody catches that exception. Nothing sends a message. The job's record says "running", and it will go on saying so.

This article covers both: how Kathikon retries ordinary failures, and the failure it does not yet handle, with the design we plan for it and the reasons that design is harder than it looks.

## Step 1: Understand the problem and set the scope

Two classes of failure, with different solutions.

**A job fails and the node lives.** The worker returned an error, raised, or exited. The dispatcher knows. It can record the failure and decide what to do next.

**The node dies with the job in flight.** A hard kill, an out-of-memory kill, a deploy that stops the VM, a power cut. Nobody knows. The only evidence is an old claim that never finished.

Requirements for the first class:

- Record every failure, with the attempt number and the reason.
- Retry with backoff, up to a limit.
- After the limit, put the job somewhere visible, not nowhere.
- Allow a worker to say "do not retry" or "come back later without counting a failure".

For the second class:

- Detect that a claim is orphaned.
- Return the job to the queue.
- Make sure a worker that is not actually dead cannot complete a job someone else now owns.

The first list is built. The second is designed and not built.

## Step 2: High-level design

```mermaid
stateDiagram-v2
  [*] --> available
  available --> claimed
  claimed --> running
  running --> completed: ok
  running --> retryable: error, attempts left
  running --> failed: error, attempts exhausted
  failed --> dead
  running --> discarded: worker says discard
  running --> scheduled: worker says sleep
  retryable --> claimed: backoff elapsed
```

The dispatcher turns a worker's return value into a storage call:

| Worker returns | What happens |
|----------------|--------------|
| `:ok` or `{:ok, value}` | `complete_job`: the job is `:completed` |
| `{:error, reason}`, or a raise or throw | `fail_job`: retry or dead |
| `{:retry, reason}` | `fail_job`, same path as an error. The dispatcher adds a `force_retry` flag, but nothing in storage reads it today, so it cannot push a job past `max_attempts` |
| `{:discard, reason}` | `discard_job`: terminal `:discarded`, no retry |
| `{:sleep, seconds}` | `defer_job`: back to `:scheduled`, no failure recorded |

Notice `{:sleep, seconds}`. It lets a polling worker say "not ready yet" without burning an attempt. It is cheaper than a retry and more honest in your error logs.

## Step 3: Design deep dive

### Retries, in numbers

`fail_job` runs in one transaction. It appends an entry to the job's error list with the time, the attempt number and the inspected reason. Then it branches. If the attempt number has reached `max_attempts`, the job moves to `:failed` and straight to `:dead`. Otherwise it becomes `:retryable` with a new `available_at`.

The backoff is `attempt² × 5` seconds, capped at 86,400:

| Attempt that failed | Wait before the next |
|---------------------|----------------------|
| 1 | 5 s |
| 2 | 20 s |
| 3 | 45 s |
| 10 | 500 s |

The default `max_attempts` is 20. A job that fails every time makes 20 attempts, and waits between them add up to 5 × (1² + 2² + … + 19²) = 5 × 2,470 = 12,350 seconds, a little over three and a half hours. The cap is never reached at that setting.

That is arithmetic on our defaults, nothing more. It does not tell you the right numbers for your jobs. A job that talks to a flaky vendor and a job that resizes an image deserve different `max_attempts`, and the per-job option is there for that.

Two states deserve a word. `:discarded` means a worker decided to stop. `:dead` means the system gave up after attempts ran out. They are separate on purpose: one is a verdict, the other is an exhaustion. They also help when you triage. A pile of `:discarded` means a worker is rejecting inputs. A pile of `:dead` means something it depends on broke.

### The failure we do not handle

When the node dies, the job stays `:running`. The claimant, a map with node, pid and claim time, sits on the record. The docs tell operators to find stuck jobs in a shell and move them by hand. That is not a design. It is an apology in a runbook.

Kathikon's `Kathikon.Lifeline` module is a stub. Its `start_link/1` returns `{:error, :not_implemented}`. The doc comment describes the intent: detect jobs stuck after lease expiry and return them to the queue.

### What free Oban does, and what paid Oban adds

Checked 2026-11-26.

Free Oban rescues orphans. Its feature page describes Rescuing as: "Return jobs orphaned by a crashed or restarted node back to available so they run again." You turn it on with `lifeline: Oban.Lifeline`.

Paid Oban has a module with almost the same name. The page for Pro Lifeline says: "Accurately identify orphaned jobs and return them to the queue. Repair stuck workflows and chains, and optionally retry jobs that have exhausted their attempts." Two points from that text. The paid version's pitch includes repairing workflows and chains, which are paid features themselves, so it follows that someone running only the free product has less to repair. And "optionally retry jobs that have exhausted their attempts" is a recovery behaviour that the free page does not mention.

I will not say more than the pages say. Whether and how the free rescuer differs in accuracy from the paid one is not something I have verified.

The honest point for this series is simpler. The free product handles the node-death case, and ours does not. If your decision hinges on this, it should hinge on this.

### The design we plan, and why it is not "reset after N minutes"

The plan for v0.7.0 adds three fields to a claimed job: a lease owner, a lease token and a lease expiry. A dispatcher sets a lease when it claims. A running worker extends it with a heartbeat. A lifeline process ticks, finds jobs whose lease has expired, and moves them back to `:available` or `:retryable` with a history event.

A cruder design exists: any job `:running` for more than N minutes is dead, so reset it. It is much less code, and it is wrong in a way that causes duplicate work.

Consider a job that legitimately runs for forty minutes. Under the crude rule it is reset at minute N while still running. Now two workers run it. A lease with a heartbeat avoids that: the lease only expires if the owner stops talking.

The lease token covers a different case. Suppose a node is slow, paused, or partitioned rather than dead. Its lease expires, the lifeline returns the job, a second worker claims it, and then the first node wakes up and tries to mark the job complete. Without a token check the late writer wins. With one, the late write is rejected because it carries an old token. That is the reasoning behind the field and I have labelled it as inference, because the token is in the plan and the code does not exist yet.

Three questions the plan leaves open, and where I expect the work to go:

- **Whose clock?** Lease expiry compares timestamps. If the lifeline's clock and the claimant's clock disagree, leases expire early or late. Comparing only against the lifeline's own clock avoids part of that.
- **What does a rescued job count as?** An orphaned attempt could count as a failed attempt, which protects you from a job that kills the node every time, or not, which is gentler on a one-off deploy. A poison job that crashes the VM can otherwise be rescued forever.
- **What about a node that is merely in the middle of a deploy?** A rolling deploy stops nodes cleanly. Graceful shutdown that stops claiming and drains running jobs would avoid creating orphans at all. That is also unbuilt.

None of this removes the need for idempotent workers. A rescued job, or one whose first run did finish its side effect just before the node died, will run twice. This is the at-least-once promise from article 1, at work.

## Step 4: Wrap up

What works: failure recording, quadratic backoff with a cap, a limit, a dead state for exhausted jobs, a discard state for verdicts, and a way to defer without failing.

What does not: nothing recovers a job stranded by node death. That is a bigger gap than any feature on the roadmap, and free Oban already covers it.

If you run Kathikon today, you need a deploy process that drains queues first, a single node you trust, or a willingness to repair stuck jobs by hand. I would rather say that than imply the lifeline exists because the module has the right name.

## Reference materials

1. Oban feature pages (Rescuing, Pro Lifeline), checked 2026-11-26: <https://oban.pro/pro>
2. Kathikon failure handling: `lib/kathikon/storage/mnesia.ex` (`fail_job/3`), `lib/kathikon/dispatcher.ex`, `lib/kathikon/job.ex` (`backoff_seconds/1`)
3. Kathikon lifeline stub: `lib/kathikon/lifeline.ex`
4. Lease and lifeline plan for v0.7.0 (planned, not yet released)
5. Operational runbook, stuck jobs: `docs/phase-1-operations.md`
