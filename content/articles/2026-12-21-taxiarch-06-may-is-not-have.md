---
title: "May is not have"
description: "Authorization says an operation is permissible. Allocation says how much is actually available. Priority chooses among allowed work. It does not mint new powers."
date: 2026-12-21
tags:
  - agents
  - allocation
  - authorization
  - resources
  - budgets
draft: true
authors:
  - Thanos Vassilakis
series: taxiarch
---

Three agents, each allowed to spend, together blow the ceiling. Each request, asked about on its own, is individually within policy. The authorization engine can honestly say yes three times. The money is still gone.

Permission is not a budget. A policy engine that answers one request at a time cannot see a collective constraint. That is not a model failure. It is a category error. The agents did what they were allowed to do. The mission still overspent, because nobody asked whether the share was actually there.

The article follows.

---

A mission has a budget. Three agents each believe they are allowed to spend. Each request is individually within policy. Together they exceed the ceiling.

That is the difference between permission and allocation. Access control answers "may this principal do this to that object". Resource management answers "is there any left, and who has already reserved it". Operating systems have kept those questions apart for decades. Agent platforms often glue them back together because both answers happen to be needed before a tool call. Gluing them is how a grant of "may spend up to $10,000" is mistaken for a promise that $10,000 is waiting.

## Four questions, not one

Authority answers whether an operation is permissible. Allocation answers how much is available. Reservation answers whether capacity is committed. Consumption answers what has been used.

A control plane defines doctrine, authority and collective constraints. A resource authority owns authoritative accounting of a resource or a collective constraint. A resource manager allocates actual resources and enforces capacity atomically. Those roles may live in one system or in several. They are still different jobs. Implementing an allocation protocol is not enough to be trusted. Managers are identified, accredited, authorised participants with jurisdiction and declared guarantees.

Authorization and allocation must both succeed where required. Neither substitutes for the other. An agent with a valid clearance to call a paid model still needs the budget. An agent with leftover budget still needs the clearance.

Resources are not all the same shape. They may be consumable, renewable, exclusive, shared, rate-limited, conditional or composite. A model service can simultaneously consume money, use renewable compute, have rate limits and restrict which models may be called. Not every resource supports reservation, reversibility or transactional consumption. Pretending they do produces accounting that looks exact and is not.

The same split shows up with compute and rate limits, not only money. Three agents allowed to call a model can still melt a quota. Authorization without accounting is how a permitted demo becomes an unpaid invoice, or a queue that never drains. A file lock is another shape: two authorised writers, one exclusive resource. Permission does not tell you who holds the lock.

## Collective integrity

For a strictly bounded consumable resource the invariant is ordinary:

```text
committed consumption + outstanding unconsumed reservations ≤ authorised mission budget
```

Relationship inference can derive who is related to whom. It is not a transaction engine. The designated accounting system has to enforce the invariant. Datalog can tell you that three runs belong to the same mission. It cannot, by itself, stop the third reservation from committing after the first two have already taken the money.

The following numbers are illustrations, not measurements of a running system. Three independent reservations of 6,000, 4,000 and 3,000 against a 15,000 ceiling leave 2,000. Three independent requests of 6,000, 7,000 and 5,000 do not. A set of delegated quotas that totals 23,000 against the same ceiling must be rejected. In the archive these examples also appear with each sortie allowed to spend up to 10,000 individually. Individual ceilings that sum past the collective ceiling are how well-behaved children still bankrupt the parent.

Proposed strategies differ in guarantee and cost.

**Central reservation.** Each manager obtains an authority-side reservation before consumption. Stronger global constraint. Pays in coordination and availability.

**Delegated quotas.** Bounded, non-duplicable allocations with locally enforced limits. Allows disconnected activity. Can fragment utilisation.

**Optimistic accounting.** Later reconciliation. Can overshoot. Allowed only where doctrine tolerates bounded exposure.

The mission charter, the resource classification and doctrine choose the strategy. An agent does not. A planner that quietly switches from central reservation to optimistic accounting because the reservation service is slow has rewritten the guarantee. That is a doctrine change, not a retry.

Resource allocation mechanisms must declare their consistency, availability and enforcement guarantees. Doctrine decides which guarantees are acceptable for a given operation. An undeclared guarantee is a rumour. "We usually stay within budget" is not a guarantee. Neither is a dashboard that updates after the spend.

A useful scene is the research mission that must call a paid model, write to a store, and stay inside a weekly ceiling. The clearance loop can allow the model call. The resource manager still has to reserve the tokens or the money. If the manager is unreachable and doctrine required a reservation, the honest outcome is delay or denial. Continuing because the agent already received an allow from the policy engine spends a guarantee nobody declared.

## Priority is not a skeleton key

Priority governs competition for resources. It does not confer additional security authority. Proposed default bands — emergency, mission critical, operational, support, opportunistic — are engineering proposals, not a military standard. Authorised command assigns priority. Agents may request escalation. They do not award it to themselves.

A high-priority operation still has to be permissible. Priority chooses among allowed work when capacity is scarce. It does not open a classified store, and it does not increase a financial authority because the dashboard went red.

The failure mode is familiar from on-call culture. Something is urgent, so the usual gates feel like bureaucracy. An agent that can mark its own work emergency, and a platform that treats emergency as a bypass, will produce a stream of emergencies. Urgency is a reason to choose among permitted operations. It is not a reason to invent a new permission.

Preemption is similarly governed. Allocations may be displaced only under authorised policy and in accordance with declared interruption and recovery semantics: freely preemptible, checkpointable, graceful, protected, irreversible. The control plane governs whether displacement is allowed. Managers know what interruption actually does to the resource. Resumption needs a fresh allocation decision. Revocation stops future authorised consumption. It does not reverse a settled payment.

## Emergency is not a bypass

Bounded emergency authority must remain explicitly governed, scoped, time-bounded and auditable. Contingency clearance is authority pre-established for defined conditions. Emergency clearance is newly granted by an authorised principal. Neither is a universal break-glass path. Fuzzy evidence cannot waive mandatory conditions. "The model said this was urgent" is not a doctrine.

Deconfliction — stopping independently operating agents from interfering with one another — lives here as much as in the mission plan. Two runs can both be authorised to write the same record. Allocation and reservation are how you notice before the writes land. The same is true of two helpers both authorised to spend from one ceiling. Individually they may be within grant. Collectively they need a reservation, a quota, or an explicit acceptance of overshoot.

Once resources cross organisational borders, permission and allocation have to survive a second jurisdiction. A partner who is allowed to contribute compute is not thereby allowed to spend your budget. A host who admits a run is not thereby the accountant for the home mission. Federation does not collapse those questions into a shared allow-list.

Return to the three agents. Each was allowed to spend. None of them had been given a reserved share. The policy engine answered a permission question and the invoice answered an allocation question, too late. A ceiling that is only checked after consumption is a report, not a control.

---

**Previous:** [Discovery is not trust](https://thanos.github.io/articles/2026-12-21-taxiarch-05-discovery-is-not-trust/)

**Read next:** [Sovereign theatres and contracts](https://thanos.github.io/articles/2026-12-21-taxiarch-07-sovereign-theatres-and-contracts/)

**Series:** [Authority for autonomous agents](https://thanos.github.io/series/taxiarch/)
