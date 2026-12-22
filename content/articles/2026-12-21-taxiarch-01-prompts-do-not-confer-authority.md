---
title: "Prompts do not confer authority"
description: "An agent that can be talked into an action is not a security boundary. Authority has to be issued, scoped and enforced at the resource, independently of the runtime that happens to be running the model."
date: 2026-12-21
tags:
  - agents
  - identity
  - authorization
  - AI security
  - capabilities
  - zero trust
draft: false
authors:
  - Thanos Vassilakis
series: taxiarch
---

A retrieved document tells the agent to export the ledger. The system prompt asked it not to. The agent does it anyway, because the tool was available and the prose was persuasive.

If that sentence sounds like a training problem, the architecture is already wrong. A prompt is a suggestion to a reasoner. Authority is a fact about what a protected resource will accept. Those two things meet only if something other than the reasoner is allowed to say no.

The article follows.

---

The usual story is that the model is the system. You write a careful system prompt, you tell the agent which tools it may touch, and you hope the next retrieved document is not more convincing than your instructions.

That is a reasonable way to brief a person. It is a poor way to govern a process that will call APIs. People can be persuaded and still be held to a badge, a dual-control rule, a payment limit. Agents, in most current platforms, are persuaded and then trusted with the badge they minted for themselves.

## Complete mediation, restated for tools

In 1975 Saltzer and Schroeder wrote down a short list of protection principles that still embarrass most systems. Two of them matter immediately here.

**Complete mediation.** Every access to every object must be checked. Not the first access. Not the access the developer remembered. Every one.

**Least privilege.** A program should run with the smallest set of rights that lets it finish the job, and those rights should last no longer than the job.

Agent platforms routinely skip both. The runtime starts a process, feeds it context, and lets it call tools. A policy file, if one exists, is consulted at login or at tool registration. After that the agent holds a token, a connection string, or a shared API key. The resource — a database, a payment rail, a file share — often trusts whoever presents that secret. The prompt asked the model not to export the ledger. The prompt is not the enforcement point.

Complete mediation for agents is duller than a system prompt and harder to sell. Every protected operation — read this record, send this payment, call this model — has to pass through a check that the agent cannot skip by being clever, compromised, or merely confused. If the check lives inside the agent framework, every new framework becomes a new security product.

## Capabilities, not vibes

Capability security, from Dennis and Van Horn through the later work of Miller and others, treats authority as an unforgeable reference to an object together with a set of rights on that object. You do not get to open a file because you know its name. You get to open it because you hold a capability that says so. Capabilities can be passed on, and when they are passed on they can be narrowed. They are not supposed to be widened by the recipient.

That is the right shape for agents. A tool allow-list in a prompt is not a capability. It is a request that the model behave. A capability, or something that behaves like one, is what the ledger itself honours.

I am not claiming a new security primitive. Capability systems, workload identity, and the later zero-trust literature already said the important sentences. Authenticate is not authorise. Discovery is not trust. A name is not a credential. Agent platforms keep rebuilding the easy half — identity in a config file, a shared key, a prompt with a list of tools — and then discovering the hard half after something has already been sent.

## Four jobs that should not share a process

Most agent stacks mix four jobs.

**Issue identity and grants.** Who is this run, for what mission, with what maximum authority.

**Decide.** Given principal, action, resource and context, is this operation allowed.

**Execute.** Start the process, feed it context, let it reason. Python, Elixir, a hosted agent service. The runtime is a client of the security plane, not the security plane.

**Enforce at the resource.** Gateways, proxies, middleware sitting next to the thing that actually has the data or the money. They do not ask the agent whether it still feels authorised.

When those jobs sit in one place, a compromised agent can enlarge its own world. Runtime independence is not a slogan. If the security plane has to live inside the agent framework, you cannot change runtimes without rewriting security, and you cannot trust a runtime you do not own.

A concrete failure looks like this. An agent is registered. Someone logs it in. It can now call the payments API, because it is "in the system". Registration was treated as trust. Authentication was treated as permission. The payments API never saw a grant scoped to purpose, amount, duration and constraint. It saw a token.

Every participating entity needs an identity: agent, human, service, tool, resource, generated artefact. That is not a grant. Commissioning issues an operational identity for a particular attempt. Clearance is the current effective authority. A credential is a proof, not a name. Knowing an identifier is not enough.

The ledger export from the opening is the same failure in miniature. The retrieved document was untrusted input. The model treated it as an instruction. The tool accepted the call because a process held a working secret. Three layers, and none of them was a grant scoped to that export, for that purpose, at that time.

Authority has to originate from an authenticated, authorised principal. Instructions and prompts cannot confer it. If a model invents a reason to read a ledger, the ledger still asks for a clearance that covers that read, for that purpose, for that time.

## Mission Command, without the costume

There is an older operating philosophy that maps surprisingly well. Mission Command, in military usage, is centralised intent and decentralised execution. The commander states the purpose and the constraints. Subordinates act within those bounds without asking permission for every step.

That is what you actually want from agents. You do not want a human clicking approve on every tool call. You also do not want the agent inventing its own mandate because the objective got harder. The control plane states doctrine, commissions the participants, and enforces the envelope. Inside that envelope the agents remain autonomous.

I like aviation language because it already distinguishes the mission from the aircraft, the tasking order from the takeoff, and the flight recorder from the radio chatter. Military aviation has a discipline called Air Tasking, inside Command and Control. Its terms map, in my head, onto agent work: mission, mission package, rules of engagement, commander's intent, delegated authority, operational envelope, deconfliction, abort, after-action report.

A reviewer I asked to be critical said the military framing was a cost. A second vocabulary on top of the security terms. That criticism is fair. If the glossary becomes the product, the design has failed. The design I actually care about is smaller. An agent run gets its own identity. Its authority is scoped to the task. When the mission aborts, everything derived from that run is revoked. The runtime may still be spinning. Enforcement must not care.

## What this is not

This is a design argument, not a shipping control plane. I am not going to write as if credential formats, lease protocols and deployment evidence were already settled.

I am also not claiming that a control plane makes an authorised action a wise action. Authorization asks whether an operation is permitted. It does not ask whether the agent understood the customer's intent, or whether the payment should have been made. Those are different questions. Mixing them produces systems that feel safe because the logs look tidy.

The next piece is about identity. Specifically, why a persistent agent definition, a particular run, a mission and a credential are four different objects, and why collapsing them is how revocation becomes theatre.

---

**Read next:** [A sortie is not an agent](https://thanos.github.io/articles/2026-12-21-taxiarch-02-a-sortie-is-not-an-agent/)

**Series:** [Authority for autonomous agents](https://thanos.github.io/series/taxiarch/)
