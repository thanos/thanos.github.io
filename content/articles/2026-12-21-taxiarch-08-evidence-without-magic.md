---
title: "Evidence without magic"
description: "The journal of what was decided and what was done is not a search index. Temporal consistency says when a revocation becomes real. The threat model says what this architecture refuses to promise."
date: 2026-12-21
tags:
  - agents
  - audit
  - Flight Recorder
  - threat model
  - temporal consistency
draft: true
authors:
  - Thanos Vassilakis
series: taxiarch
---

After the incident, the useful question is not what the model said.

It is what was commissioned, what clearance was in force, what the enforcement point accepted, what resource was consumed, and whether a revocation had already been committed when the operation was allowed. If those facts live in chat transcripts and a search index that is eventually consistent, you do not have an after-action report. You have a reconstruction project. The model will happily narrate a reason. The resource paid, or it did not. Those are different kinds of evidence, and only one of them moved money.

The article follows.

---

The durable, queryable journal of operational evidence is sometimes called a Flight Recorder. The name is borrowed. The requirement is not. Accountability means every security decision, delegation and lifecycle transition is attributable and auditable. A pile of application logs is not that.

I like the aviation name because a flight recorder is not the radio chatter and it is not the pilot's memory. It is the record of what the aircraft actually did. For agents, the equivalent has to survive a compromised runtime, a chatty model, and a dashboard that was built for convenience.

## Four responsibilities, not one bus

**Authoritative state** holds identities, missions, delegations, passports, clearances and revocations.

**A durable append-only journal** records events.

**Authenticated subscriptions** deliver changes to the parties that need them.

**Reasoning** runs over authoritative facts.

A transport is not an authoritative event store. An eventually consistent search index may help an investigation. It is not truth for revocation or authorization. If the index is faster and slightly behind, that is fine for a dashboard and unacceptable as the thing a payment gateway consults before releasing funds.

The failure is easy to build by accident. Someone indexes the journal for search. The search is pleasant. Later, a gateway asks the search index whether a run is still cleared, because the index is local and the control plane is busy. The index is thirty seconds behind. A revocation committed twenty seconds ago has not arrived. The payment goes out. The dashboard, a minute later, looks tidy.

Predicate subscriptions let enforcement points follow changes affecting a resource, and let runtimes follow missions without knowing event identifiers. Notifying the agent is not enforcement. The resource-side point has to hear the news as well. An agent that has been told it is grounded, and that chooses to ignore the news, is a threat the architecture already assumed. An enforcement point that never heard the news is a design failure.

Revocation persistence and event publication must not silently diverge. An outbox or equivalent change-data-capture is a candidate. Particular brokers and databases can be discussed. None of them is the architecture. Anyone who tells you this design "runs on" a particular broker is ahead of the work.

Replay matters after the incident as much as delivery matters during it. Reproducing a reasoning result needs an identifiable snapshot of facts, rules, contract revisions and reasoning semantics. If the journal kept the conclusion and threw away the inputs, you can show what someone decided. You cannot show why the decision was allowed to be made.

## When a revocation becomes real

Temporal consistency is easy to blur. Leslie Lamport's happened-before relation is the old reminder that distributed events do not share a single clock unless you build one. You do not need the paper. You need three facts kept apart.

**Committed revocation** changes authoritative state.

**Enforcement confirmation** records that a declared boundary has applied it.

**Completed effects** are what already happened in the world.

Neither of the first two undoes the third. A settled payment is not reversed because a later revoke succeeded. The journal records the payment. It does not pretend the money came back.

Inside a strict enforcement boundary, no acceptance ordered after committed revocation may succeed using the revoked authority. An earlier allow response is not enough. Already accepted work follows its declared cancellation or interruption semantics.

Each protected operation declares its acceptance unit, required authority freshness, and cancellation semantics. A stream cannot treat unbounded future release as one unrestricted acceptance. A payment is a unit: once the rail has settled, the effect is complete. A long export is not one unit unless you have decided, in advance, that the whole release was one acceptance. If you have not, a revoke in the middle of the export has to stop the rest.

Offline authority, where doctrine permits it, is bounded by scope, validity and resource constraints. Known revocation stops further dependent acceptance. Issuance starts a lease; delayed delivery does not restart it. If trustworthy timing is lost, further dependent offline acceptance stops. After restart or loss of revocation or accounting state, the default is online revalidation.

That last rule is the Kubernetes restart scene from earlier in the series, seen from time rather than identity. A process comes back. It presents a credential. If the enforcement point cannot tell whether a revocation happened while it was down, the safe default is to ask, not to resume from the last cached allow. A lease that is reissued because the message arrived late is how expiry becomes optional.

Every authority-sensitive decision binds to an identifiable, dependency-consistent evaluation context: facts, contracts, doctrine, grants, revocation state, risk inputs, evaluation time, and the versions of reasoning and policy. A decision must not stitch together incompatible snapshots because each piece was fetchable on its own. An old but reproducible allow, presented after revocation, is still stale. Replayability is not freshness.

Clock algorithms, numerical lease limits and storage engines remain specification work. The obligations are the architecture. The mechanisms are not yet chosen. A lost response after a command is not proof that the command failed. Retry has to recover the committed result rather than commission twice, or spend twice.

## What a threat model will not claim

A useful threat model assumes hostile participants and inputs. Agents, prompts, retrieved content, tools, observations, inspectors and federation peers are not inherently trustworthy. Authentication does not establish benevolence or factual truth.

Protection binds to the actual operation: identity, organisation, resource, action, material parameters. It does not rely on an agent obeying instructions or voluntarily honouring revocation. An approval for one destination does not authorise a substituted destination. A prompt that asks the agent to export is a request. It is not a grant.

It also bounds the claims.

- No universal prevention of prompt injection.
- No guarantee of secrecy after plaintext reaches an uncontrolled runtime.
- No promise that every authorised action is correct or beneficial.
- No unlimited availability.
- No rollback of irreversible effects.
- No safety after total compromise of the supporting authority or enforcement boundary.

Stronger guarantees need additional controls and review.

Trusted components are guarantee-specific. Credential validation, authoritative evaluation, durable commit, protected configuration, and the resource acceptance path support authorization guarantees. If a risk result can decide whether an action is allowed, that evaluation path is security-relevant, even if someone labelled it advisory.

A compromised agent can still misuse powers it legitimately holds. Narrow grants reduce that exposure. They do not prove intent. Partitions and overload may make strict operations unavailable. That is a cost of refusing to fail open. Safety sometimes looks like denial of service. The alternative is a platform that keeps accepting work because the reasoner is busy.

Accepted requirements are not evidence that controls have been implemented, verified or deployed. This series is a design argument. I would rather say that plainly than dress an architecture up as a product.

## What I actually think

Agent platforms need an Air Boss more than they need another policy engine. I said that in a shorter note a few days ago, half joking about acronyms. The joke still works. The serious version is this series.

Treat agents as autonomous actors with identities, envelopes and abort. Keep execution independent of the plane that grants authority. Intersect permissions. Run clearance as a loop. Do not confuse discovery with trust, or permission with allocation. Let organisations stay sovereign. Do not let a contract mint a permission. Write the evidence down.

Whether the aviation vocabulary survives contact with a real implementation is a fair question. Whether agents can keep running on prompts and shared keys is not.

---

**Previous:** [Sovereign theatres and contracts](https://thanos.github.io/articles/2026-12-21-taxiarch-07-sovereign-theatres-and-contracts/)

**Start of series:** [Prompts do not confer authority](https://thanos.github.io/articles/2026-12-21-taxiarch-01-prompts-do-not-confer-authority/)

**Series:** [Authority for autonomous agents](https://thanos.github.io/series/taxiarch/)

**Earlier note:** [Agents need an Air Boss](https://thanos.github.io/articles/2026-12-10-air_boss/)
