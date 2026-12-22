---
title: "Sovereign theatres and contracts"
description: "A run keeps its canonical identity across jurisdictions. Each host still admits, restricts and expels. Coalitions are contracts. An obligation is not a permission."
date: 2026-12-21
tags:
  - agents
  - federation
  - coalitions
  - contracts
  - Hohfeld
  - deontic logic
draft: true
authors:
  - Thanos Vassilakis
series: taxiarch
---

A partner's agent arrives with a copied allow-list. Someone calls that federation.

It is not. Federation is two sovereign organisations agreeing what they will recognise, what they will not, and what happens when one of them changes its mind. A copied allow-list is how you import someone else's incident. The partner's list was written for the partner's doctrine, the partner's assets, and the partner's idea of who may spend. Pasting it into your gateway does not make those facts yours, and it does not make your facts theirs.

The article follows.

---

The first version of an agent platform is usually one organisation, one runtime, one policy file. Then a partner wants to send a run into your environment, or two teams form a temporary coalition, or a child agent runs in someone else's cloud. At that point shared API keys and a copied allow-list stop being architecture and start being an incident waiting for a name.

The federation model keeps a run's canonical operational identity and original commission. Each host creates a local registration. That registration is an associative object, not a replacement identity. The run can be registered in more than one host at once. Each host may admit, restrict, ground or expel inside its own jurisdiction.

Call the host a theatre if you want the aviation word. The translation is a sovereign operating environment: your cloud, your data, your enforcement points, your doctrine. Crossing into it is a local decision. It is not a promotion of the visitor into your staff.

## Persistent identity, local values

Some values travel with the run: operational ID, original issuer and commission, agent identity, run ID, mission lineage, parentage, sponsor, provenance, creation time. Local values do not: registration ID, recognising authority, accreditation, clearance, credentials, allocations, priority, risk, rules of engagement, validity, expiry.

Replacing the identity at the border looks tidy and wrecks lineage, revocation and audit. If every host mints a new identity, an incident in your theatre and a commission in theirs become two stories that nobody can join. The preferred compromise is persistent issuer-qualified identity, local credentials with explicit audience, local clearances, cryptographic bindings and selective disclosure. Optional pairwise pseudonyms can reduce correlation without changing the canonical lineage.

Operational identity continuity does not imply credential portability, and it does not imply unrestricted disclosure of identity attributes. A host that needs to know the run is commissioned does not automatically need the whole passport. A token minted for the home organisation should fail closed when presented to a foreign audience. Audience is not a nicety. It is how a stolen home credential stops being a visitor's key.

## Constraints intersect. Trust does not cascade.

Cross-border effective authority is the intersection of home authority, host doctrine, the federation agreement, local clearance and local risk. Neither side can unilaterally expand it.

A partner may have cleared a run to read a shared dataset. Your host doctrine may forbid onward export. The federation agreement may allow research use and forbid training. Local risk may have risen because an inspector just flagged the source. The run may do only what all of those still allow. If either side can widen the visitor's powers by itself, you do not have sovereignty. You have a shared admin account.

Trust relationships must be explicit, scoped, versioned and revocable. Trust is not implicitly transitive. If A trusts B and B trusts C, A has not thereby trusted C. Any transitive recognition needs scope, depth and purpose written down. Transitive trust is how a coalition becomes a path for a stranger. "Our partner's partner" is not a principal until someone with the power to recognise them has actually done so.

A treaty is a lifecycle-managed agreement over recognition, accreditation equivalence, authority translation, delegation, information sovereignty, resource guarantees, incident notification, revocation, audit disclosure and termination. It is not a configuration file that someone edited on a Friday.

Host revocation withdraws local recognition. It does not inherently terminate the original commission or every other registration. Revoking the original commission invalidates dependent registrations in the authoritative model, subject to the same distributed freshness caveats as any other revocation. A host that suspects compromise may advise the home authority and authorised peers. It does not become the home authority. An advisory is evidence. It is not a remote kill switch over another organisation's commission.

## Treaty, coalition, joint mission

These are different objects with different lifetimes. A treaty is standing recognition between sovereign organisations. A coalition is a contractual arrangement for collective operations. A joint mission is a particular objective. Coalition command is itself an accredited principal. It possesses only the authority delegated under the coalition contract. It is not a new sovereign.

No coalition contract may implicitly override the non-delegable security constraints of a participating organisation. Collective resource integrity still applies. Contractual consent, where the agreement requires it, does not replace security authorization or allocation.

A coalition can decide, by whatever governance the agreement names, to commission a joint mission. Majority for that decision, unanimity for a budget change, data-owner consent for a protected export: those are illustrative choices, not universal doctrine. Even after the coalition has consented, the host still has to clear the operation, and the accountant still has to find the resource. Consent is not a clearance, and clearance is not a budget.

Contracts govern normative relationships. Descriptive facts — historical parentage, a document format, the observation that something exists — need not become contracts. Commissioning lineage remains a tree. Contractual dependencies can be a graph. Cascading invalidation follows actual authority dependencies, not mere membership in a coalition. Being in the same coalition as a revoked run is not the same as holding authority derived from that run.

## Hohfeld, then deontic logic

Wesley Hohfeld, writing in 1913 and 1917, split legal relations that ordinary language mashes together. A claim-right correlates with a duty. A privilege correlates with a no-right. A power is the ability to change someone's normative position. An immunity is protection against that change.

That split matters for agents. An agent may have permission to read data and still lack the **power** to delegate that permission. Coalition command may have power to commission a mission and still lack power to amend a host organisation's doctrine. Flattening everything into "allowed / not allowed" loses the distinction between doing a thing and changing the rules.

Deontic logic, from von Wright onward, keeps obligation, permission and prohibition as distinct modalities. A prohibition is not merely the absence of a permission. An obligation to deliver a report is not a permission to export the underlying records.

## Obligation does not confer permission

This is the sentence that keeps contractual reasoning from eating the security plane. A contractual obligation shall not independently authorise an operation otherwise prohibited by applicable security policy. An authorization denial does not by itself cancel or breach an obligation. You can be obliged to deliver a report and still be forbidden to export the underlying records. The dispute belongs in the contract's resolution procedure. It does not belong in a widened clearance.

The export scene is ordinary. The coalition agreement says the research note is due on Friday. Host doctrine says the underlying customer records may not leave the theatre. An agent that treats the due date as a reason to ship the records has confused an obligation with a permission. An agent that treats the prohibition as a cancellation of the duty has confused a denial with a discharge. The duty can remain outstanding. The records can remain inside. The honest next step is amendment, a redacted fulfilment, a waiver, or adjudication. Shipping the file is none of those.

Normative relationships carry identity, parties, rights, obligations, conditions, powers, lifecycle and provenance. Applicability of a rule is established before its precedence against competing rules. Conflicts are resolved through authorised, scoped precedence, not by whoever's rule happened to load last.

The old legal maxims — *lex superior* (higher authority prevails), *lex specialis* (the more specific rule prevails), *lex posterior* (the later rule prevails) — are authorised sources of precedence. They are not unconditional algorithm stages. A newer or more specific rule cannot automatically override a non-delegable sovereign constraint. The power to create, modify or withdraw superiority is itself governed.

Unresolved ambiguity must not create dependent operational authority. The power to adjudicate a dispute does not confer the power to rewrite security doctrine. Reasoning stays separate from effects. Inference derives consequences. State transitions and external side effects are something else. A derived payment obligation is not an executed payment. Normative decisions should be reproducible from identifiable versions of contractual state, rules, facts and reasoning semantics.

None of this requires a blockchain. Smart contracts, in the usual engineering sense, mean machine-executable agreements. The substrate can be ordinary processes, a replicated engine, a ledger, or a hybrid. Determinism and signed decisions do not by themselves solve conflicting state.

The last article is about evidence. If you cannot reconstruct what was authorised, what was allocated, and what actually happened, the rest of the vocabulary is decoration.

---

**Previous:** [May is not have](https://thanos.github.io/articles/2026-12-21-taxiarch-06-may-is-not-have/)

**Read next:** [Evidence without magic](https://thanos.github.io/articles/2026-12-21-taxiarch-08-evidence-without-magic/)

**Series:** [Authority for autonomous agents](https://thanos.github.io/series/taxiarch/)
