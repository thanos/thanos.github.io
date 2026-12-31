---
title: "Clearance is a loop"
description: "A grant issued at commissioning is already stale. Nested observe-orient-decide-act loops revise clearance from evidence, without letting risk scores waive an absolute invariant."
date: 2026-12-31
tags:
  - agents
  - OODA
  - clearance
  - risk
  - fuzzy logic
  - Datalog
draft: false
authors:
  - Thanos Vassilakis
series: taxiarch
---

Clearance is issued at 09:00. At 11:40 an ancestor is revoked. At 13:10 a source the agent is still reading is reclassified. At 15:00 the badge from 09:00 is treated as current.

A badge issued in the morning is already a poor description of the afternoon. Agent runs last long enough for the world to change. If clearance was decided once, the system is governing a world that no longer exists. The payment that goes out at 15:05 is then authorised by a fact that stopped being true hours earlier.

The article follows.

---

The usual clearance is a badge. You show it at the door, the door opens, and for the rest of the shift nobody asks again. That works when the shift is predictable and the badge is hard to copy. Agent runs are neither. A tool returns something unexpected. An ancestor is revoked. A credential ages. An asset is reclassified. A heartbeat fails.

Clearance has to be continuous. Nested Observe–Orient–Decide–Act loops watch evidence, interpret it, decide, and enforce revised authority. Boyd's OODA is the rhythm. It is not a mascot.

Walk the morning badge through the afternoon. At 09:00 the research run is cleared to read two filings and an accredited internal note, and to draft a summary for a named recipient. At 11:40 the parent that commissioned it is revoked because a credential leak was confirmed. The child is still spinning. At 13:10 one of the filings is reclassified after an inspector finds personal data that the original passport missed. At 14:55 the agent requests a tool it has never used, to fetch a "better source". At 15:00 a gateway that still caches the 09:00 allow lets a write through. Every one of those events is a reason to reassess. None of them is a reason to ask the model whether it still feels authorised.

## What Boyd actually said, briefly

John Boyd's Observe–Orient–Decide–Act loop was a way of talking about tempo in conflict: the side that can observe, make sense of what it sees, decide and act faster than the other side has an advantage. Orientation is the heavy part. It is where models, experience and new information meet. A loop that observes and then acts without orientation is just a twitch.

For agents, Observe is not "the model thought about it". It is telemetry, discoveries, failed heartbeats, asset reclassification, ancestor revocations, inspector findings. Orient is inference and risk assessment over those facts. Decide is authorization. Act is enforcement and lifecycle change: a new clearance revision, a restriction, grounding, recall.

The agent's own mission reasoning can run alongside this. The agent may request a flight-plan amendment or a retasking. The security loop does not merge with the execution loop. One decides what the mission should try next. The other decides what the mission is still allowed to try. If those two collapse into one process that both plans and authorises, you have reinvented the system prompt with extra steps.

There is also a timescale problem. The runtime operates at tool-call tempo. A clearance loop can run slower — reassess after an ancestor is revoked — or faster — refuse a newly classified asset — without sharing mutable state with the agent. The coupling is evidence in, revised authority out.

## Risk is contextual. Invariants are not.

Risk is contextual and continuously assessed, but security invariants are absolute.

Reading a document might ordinarily be low risk. The risk changes with sensitivity, provenance, destination, the agent's recent behaviour, and the consequences of disclosure. Lotfi Zadeh's fuzzy sets, from 1965, are the honest way to talk about graded membership: this disclosure is not simply "safe" or "unsafe". It sits somewhere on a scale, and the scale has to be versioned, because yesterday's calibration is not today's.

Uncertainty is separate from risk. A shaky observation should not be laundered into a confident allow. Membership functions and rules need versions. Calibration is open work. What a risk score must not do is waive expiry, revocation, an explicit prohibition, or normative precedence. A favourable assessment is not a permission. An expired credential stays expired even if the mission is urgent and the model is very sure.

A concrete graded case: exporting a redacted summary to a named internal recipient may sit at a moderate risk. Exporting the same underlying ledger to an unknown destination sits much higher. The two are not the same decision, even if both are "a write". Fuzzy assessment is how you talk about that difference without pretending a binary label was honest. The allow or deny that follows is still binary. The resource does not need a percentage. It needs to know whether this operation, with these parameters, may proceed.

This is where fashionable "AI risk engines" usually go wrong. They become a second policy language that can override the first.

## Three kinds of reasoning, kept apart

Three complementary mechanisms belong in the decision, and they answer different questions.

**Relationship inference.** Datalog, in the tradition of logic databases, derives facts from facts: this run is a descendant of that run; this asset is in that classification; this delegation chain reaches this sponsor. Ordinary positive Datalog is good at that. It is not a transaction engine, and it is not by itself a full theory of obligations and exceptions.

**Graded risk.** Fuzzy assessment says how acceptable the operation is in context. It informs the decision. It does not replace it.

**Final allow or deny.** A policy language in the Cedar family answers a closed question about principal, action, resource and context. Allow or deny. Not a vibe.

A later defeasible layer may handle contractual ambiguity. None of that needs to be implemented for the design claim to hold. The important claim is the separation, not the brand names. If a risk engine can silently overturn a deny, you do not have a policy. You have a suggestion.

## Grounding, recall, and the paperwork of a revision

Clearance can be revised without issuing a new identity or breaking lineage. An approved amendment creates a new revision. Old revisions remain evidence. They cannot be reused as current authority.

Grounding suspends operational clearance. Recall withdraws it. Stand-down orders operations to cease. Whether the previous clearance remains usable during reassessment depends on doctrine, risk and the reason for the change. There is no universal "keep going while we think". There is also no universal "freeze the fleet because one child asked a question".

Authoritative attenuation is immediate in the model. Remote enforcement may lag. Candidates for closing that gap include clearance revisions, revocation epochs, bounded leases, and live checks for sensitive actions. Numerical limits are not chosen. Anyone who quotes a millisecond figure for this design today is inventing it.

When explicit instructions run out, people reach for commander's intent: the higher-level purpose that still constrains action. That is a useful idea for planners. It is a dangerous idea for enforcement. Intent is not a blank cheque. The envelope still has edges. Rules of engagement still apply. If the agent cannot complete the objective inside the remaining envelope, the honest outcome is a request for retasking, not a quiet widening of the grant.

Authorization asks whether the action is permitted. Viability asks whether the remaining authority can still do the job. Those questions belong to different components.

The 15:00 badge is then a simple test. If the gateway still honours the morning allow after the ancestor was revoked and the source was reclassified, the loop never closed. Telemetry without a revised clearance is just a log of the accident.

## The loop needs something to be about

A clearance loop that only watches the agent is half a loop. The other half is the world the agent wants to touch: assets, classifications, derived artefacts, unfamiliar sources. Discovery is not trust. That is next.

---

**Previous:** [Permission is an intersection](https://thanos.github.io/articles/2026-12-21-taxiarch-03-permission-is-an-intersection/)

**Read next:** [Discovery is not trust](https://thanos.github.io/articles/2026-12-21-taxiarch-05-discovery-is-not-trust/)

**Series:** [Authority for autonomous agents](https://thanos.github.io/series/taxiarch/)
