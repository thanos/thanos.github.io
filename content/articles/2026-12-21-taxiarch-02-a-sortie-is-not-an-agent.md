---
title: "A sortie is not an agent"
description: "An agent definition, a run, an operational identity and a credential are four different objects. Collapsing them is how kill-the-process gets mistaken for revoke-the-authority."
date: 2026-12-26
tags:
  - agents
  - identity
  - commissioning
  - authorization
  - Statecharts
draft: false
authors:
  - Thanos Vassilakis
series: taxiarch
---

The usual kill switch is `kill -9`. The process dies. Everyone assumes the authority died with it.

It did not. The credential may still be valid. A child process may still be running. A retry may start a new process that helpfully reuses yesterday's token because "the agent is back". Process death is an operational event. Revocation is a security fact. They correlate only if you designed them to. If the only way you know how to stop an agent is to kill the process, you have a process manager, and a surviving token will finish the job the process started.

The article follows.

---

People talk about "the agent" as if it were one thing. There is a definition sitting in a registry: name, tools, owner, perhaps a model. Then there is this afternoon's attempt to do a job. Then there is the identity the security system issued for that attempt. Then there is the credential the process uses to prove itself. Treating those as synonyms is convenient until you need to stop one run without destroying the others.

I will call the particular execution a **sortie**. The word is borrowed from aviation. The distinction is not.

## Four objects, four lifetimes

| Object | What it is |
|---|---|
| Agent | Persistent registered definition |
| Run ID | Locally generated identity of one attempt, useful even before launch |
| Operational ID | Issued identity of a commissioned sortie; never reused |
| Credential | Cryptographic proof. Knowledge of an ID is not a credential |

The Run ID can exist before the process starts. That is useful when launch fails and you still need to correlate the mess. The Operational ID is issued by commissioning and bound to the run, the mission, the task and the parentage. Mission and task identifiers name the purpose and the assigned work. They are not attempts. A mission can have several attempts. An attempt should not silently become a new agent.

Commissioning establishes the operational identity. Clearance is the current grant of authority. An authorization lease is time-bound validity, kept alive by authenticated renewal. These evolve separately. You can ground a sortie without pretending it was never commissioned. You can let a credential expire without rewriting the mission charter.

A practical scene: the research agent is the same registered definition every day. Tuesday's run is asked to draft a note from public filings. Wednesday's run is asked to look at an internal book. If both runs share one identity and one token, Tuesday's incident and Wednesday's authority are the same object. You cannot revoke Tuesday.

A second scene, closer to operations. The platform launches a container, the health check fails, Kubernetes restarts the replica, and the new process comes up with the same mounted secret the old one had. Everyone is relieved that the job is running again. If that secret is yesterday's clearance, restart has just resurrected a grant that security thought it had finished with. The supervisor did its job. The security plane was never asked.

## Constitutive, then regulative

Normative multi-agent systems, in the sense used by Boella, van der Torre and others, distinguish two kinds of norm.

A **constitutive** norm creates an institutional fact. Counting as a commissioned sortie is constitutive. Until that happens, the process is a program with a network connection.

A **regulative** norm governs what an already-constituted actor may do. Clearance, rules of engagement, an operational envelope: these regulate. They do not create the actor.

Collapsing the two is how "the agent is in the registry" becomes "the agent may act". Registration is not commissioning. Commissioning is not clearance. Clearance is not a credential. Each step answers a different question, and each step can be withdrawn without rewriting the others.

## Commissioning is not activation

A pre-issued commission is not a licence to start calling protected resources. Activation has to bind the commission to an authenticated running workload. Otherwise you have a ticket for a plane that never left the stand, and someone else can try to board with it.

Two initiation patterns are enough to keep runtimes independent. The platform creates a Run ID, requests a commission, launches the workload, and the workload proves identity. Or the platform launches first, and the workload requests commissioning before any protected operation. Abandoned commissions, failed launches and stolen bootstrap credentials are not hypothetical. They are how identity systems usually get hurt.

## Lineage, not a process tree

A parent sortie may commission a child. The child gets its own Operational ID and a parent pointer. Lineage is the chain of operational ancestry. It is not the OS process tree, and it is not the graph of contracts the sorties happen to participate in.

This matters because people reach for supervision trees when they hear Elixir, or Kubernetes restart policies when they hear containers. Processes can represent authority. A PID is not an identity. Killing a process does not revoke an external credential. Restarting a process must not resurrect revoked authority.

I have spent enough time around supervision to know the temptation. If the child dies, restart it. Fine for a worker. Catastrophic if restart silently reissues yesterday's clearance because "the process is back". Decommissioning is a security transition. Process death is an operational event.

An agent can remain physically running after decommissioning. Enforcement points must still refuse protected operations. If your only kill switch is `kill -9`, you have a process manager, not a security control plane.

The same split shows up when a parent commissions a child and then the parent is aborted. The child may still be a healthy process, still holding a credential, still able to call a tool. If lineage is real, that child's authority is derived and must fall with the parent. If lineage is a comment in a log, the child keeps working because nobody modelled that it was a child. OS process trees will not save you here. A Python child launched by an Elixir parent is still a descendant if commissioning said so. A sibling container on the same host is not a descendant merely because it shares a network.

## Concurrent state, not one overloaded enum

A sortie's world does not fit in a single status field. David Harel's Statecharts, published in 1987 and later used heavily in avionics, extend ordinary state machines with hierarchy, orthogonal concurrent regions, and communication between states. That is the right tool here.

Four regions can evolve at once:

- Commissioning: preflight through decommissioned.
- Clearance: none, cleared, restricted, grounded, revoked.
- Communications: connected, degraded, disconnected.
- Security posture: unassessed through critical.

A sortie can be commissioned, grounded, still connected, and under elevated posture, all at the same time. Flatten that into `status = running` and you have thrown away the facts an incident review needs. Shlaer and Mellor, in the late 1980s, split systems into an information model, a state model and a process model. The same split still works: what exists, how it evolves, how it interacts. Agents need a fourth model those methods did not emphasise: who is allowed to trigger each transition.

These states are the control plane's authoritative view. They are not proof that a remote process has stopped. Requesting a transition, authorising it, and committing it are separate operations. That sounds bureaucratic until you try to reconstruct, after an incident, who asked, who agreed, and what actually changed.

## Why this is the second article and not the first

The previous piece argued that prompts do not confer authority. This one is the practical consequence. You cannot revoke what you cannot name. You cannot scope a task if the task, the run and the agent share one identifier. You cannot investigate an incident if the journal only knows a model name and a timestamp.

Once identities are distinct, the interesting question is what a child is allowed to inherit. That is the next article: permission as an intersection, not a photocopy of the parent.

---

**Previous:** [Prompts do not confer authority](https://thanos.github.io/articles/2026-12-21-taxiarch-01-prompts-do-not-confer-authority/)

**Read next:** [Permission is an intersection](https://thanos.github.io/articles/2026-12-21-taxiarch-03-permission-is-an-intersection/)

**Series:** [Authority for autonomous agents](https://thanos.github.io/series/taxiarch/)
