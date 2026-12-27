---
title: "Permission is an intersection"
description: "A child cannot acquire authority the parent does not have. Parent reductions constrain descendants. Expansions do not travel downhill by themselves. That asymmetry is the whole trick."
date: 2026-12-28
tags:
  - agents
  - authorization
  - delegation
  - clearance
  - capabilities
  - SecPAL
draft: false
authors:
  - Thanos Vassilakis
series: taxiarch
---

The parent agent "spawns a helper" and hands it the connection string. The helper can now do everything the string allows, which is usually everything the parent could do, and sometimes more, because nobody wrote down the subset.

That is how children become more powerful than parents. Not by attacking the system. By inheriting a secret that never knew it was supposed to be a capability. The helper's job was to summarise one filing. The string can still write to the payments API, because the parent could, and the helper now holds the same key.

The article follows.

---

Delegation looks simple in a demo. In a real system it is the moment authority either shrinks or leaks. Capability systems were built around a rule that still holds: when you pass a capability on, you may narrow it. You do not widen it. A subordinate cannot acquire authority exceeding that delegated by its superior.

Effective authority for a run is an intersection, not a union of whatever credentials happen to be in the environment.

## What is being intersected

The conceptual model is:

```text
E(s, t) = G(s, t) ∩ D(s, t) ∩ M(s, t) ∩ E(parent(s), t) ∩ R(s, t)
```

`G` is the explicit grant. `D` is doctrine — standing organisational policy. `M` is mission and task constraint. The parent term is the superior's effective authority at that time. `R` is contextual risk restriction. The root uses the sponsoring authority in place of a parent.

This is not an executable set schema. Permissions may carry predicates, budgets, obligations and time conditions. The equation is there to stop a particular class of lie: that a child can pick and choose from the parent's powers and then add a few of its own because the subtask "needs" them.

A simpler first cut is enough to see the failure. Child authority is the intersection of parent authority, the child's permitted capabilities, and the assigned subtask. If the parent may read the research book and the subtask is "summarise filing X", the child does not inherit "write to the payments API" merely because that tool was on the parent's original allow-list.

Doctrine, mission and risk belong in the later form because those things change while the run is alive. Deriving dependencies is better than rewriting every descendant by hand. Caches and materialised views still have to be correct. That engineering is not done by writing a pretty formula.

Every operational grant is bounded by purpose, resources, actions, duration and applicable constraints. A grant that says "read customer data" without saying which customers, for how long, and for what purpose, is a hope.

## SecPAL, without the paper

Becker, Fournet and Gordon's SecPAL, from Microsoft Research, is a useful picture of what delegation ought to look like. Authority is expressed as constrained logic: who says what, under what conditions, with what right to delegate further. The point is not to adopt that language. The point is that a copied connection string is not a delegation. A delegation names the issuer, the subject, the rights, the constraints, and whether the subject may pass anything on.

If the helper needs to read filing X, the parent should be able to issue a grant that says exactly that, for this run, until this time, with no further delegation. The helper should not receive the parent's long-lived database password and a hopeful instruction.

Look at the failure from the resource's point of view. The payments API sees a valid connection string. It does not see that the caller is a helper whose subtask was "summarise filing X". Complete mediation fails in a particular way here: the check, if it happens at all, is against a credential that was never narrowed. The helper is not escalating. It is using what it was handed. Delegation that copies a secret is not delegation. It is impersonation with extra steps.

A grant that cannot say "and you may not pass this on" is also incomplete. Helpers spawn helpers. If attenuation does not survive the second hop, the intersection at the top of the tree is decorative.

## Change travels downhill differently

The interesting part is not the snapshot. It is what happens when the parent changes.

| Parent event | Dependent result |
|---|---|
| Reduction | Constrain affected descendants at authoritative commit |
| Expansion | Descendants stay as they were until explicitly authorised |
| Suspension | Suspend authority derived from that parent |
| Restoration | Reassess before restoring descendant authority |
| Revocation | Cascade invalidation of derived authority |
| Expiry | Invalidate dependent authority |

Reductions are automatic. Expansions are not. That asymmetry is deliberate. If a parent loses the right to spend from a budget, the children should not keep spending because their tokens have not yet been rewritten. If a parent later gains a new power, the children do not inherit it because someone forgot to tick a box. Increases and restoration require an explicit decision. Restoration is not an undo.

Cascading revocation is a model-time invariant: terminating an execution invalidates its authority and all authority derived from it. It is not a claim of zero-latency distributed enforcement. A committed revocation in the control plane and a confirmation at a distant enforcement point are different events. The first is the security fact. The second is evidence that a particular boundary has caught up. Neither undoes effects that already completed.

The same asymmetry applies to a budget. The parent is cleared to spend from a mission ceiling. It commissions two helpers and, carelessly, gives each of them the parent's remaining authority. Individually they look constrained. Collectively they can spend the ceiling twice. Intersection has to include the parent's remaining grant after the first child has been issued a share, or children become a way to mint authority by duplication. That is still a permission problem. The accounting problem — whether the money is actually left — is a later article. Both have to be true before a payment is allowed.

## The agent may ask. It may not approve itself.

Adaptive authority is allowed in one direction only. An operational participant may request a change to its authority when circumstances change. It may never authorise its own expansion.

Three adjustment levels are enough to keep planners honest. The agent may manoeuvre inside the current envelope. It may request a clearance amendment inside available mission and delegation authority. Retasking beyond the current charter or delegation needs a superior, or a new run. The maximum potentially grantable envelope is not the same thing as current clearance. Confusing those two is how "the mission needs this" becomes "the agent took it".

Unaffected operations may continue when doctrine permits. Changes in delegated authority trigger reassessment of affected subordinate runs without unnecessarily disrupting the rest of the formation. Security wants the descendant constrained immediately. Effectiveness wants the reassessment to be targeted. Both can be true if you know which runs actually depend on the changed grant.

## Authorization is not viability

The control plane answers whether an action is permitted. Risk asks whether it is acceptable in context. Viability asks whether the remaining envelope can still accomplish the objective. The independent planner decides how to adapt. If the planner can widen its own envelope to make the plan feasible, the architecture has already failed.

The next piece is time. Intersection is a snapshot. Missions last longer than a single check. Clearance has to be a loop. A helper that inherited a connection string this morning can still be holding it this afternoon, after the parent has been reduced, unless reductions travel down without waiting for the helper to notice.

---

**Previous:** [A sortie is not an agent](https://thanos.github.io/articles/2026-12-21-taxiarch-02-a-sortie-is-not-an-agent/)

**Read next:** [Clearance is a loop](https://thanos.github.io/articles/2026-12-21-taxiarch-04-clearance-is-a-loop/)

**Series:** [Authority for autonomous agents](https://thanos.github.io/series/taxiarch/)
