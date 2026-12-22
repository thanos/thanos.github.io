---
title: "Discovery is not trust"
description: "Finding a tool, a document or a model is not the same as accrediting it. Derived artefacts keep their restrictions. Revoking a use does not unsay what was already disclosed."
date: 2026-12-21
tags:
  - agents
  - assets
  - accreditation
  - information flow
  - provenance
draft: true
authors:
  - Thanos Vassilakis
series: taxiarch
---

The agent found a new API, called it, and the write-up said the system had "integrated" with the source.

Noticing is not accreditation. A successful call is not a trust decision. If discovery automatically promotes a resource into the trusted set, the agent is writing security policy by being curious. The next run, and the next team, will treat that first successful call as if someone had decided the source was fit for use. Nobody decided. The agent merely connected.

The article follows.

---

Agent demos love a new tool. Someone asks a question, the agent searches, finds an endpoint, calls it, and the slide says the system now has another capability. In a governed system, noticing is reconnaissance. It is not permission for every later caller to treat the source as safe.

An **asset** is an identifiable resource: data, a document, a tool, a model, an endpoint, a derived artefact. Its passport carries identity and security metadata. Accreditation approves specified uses. It is not universal trust, and it is not permission for every principal who happens to be authenticated. A model that is accredited for summarising public filings is not thereby accredited for reading an internal book. A tool that is accredited for retrieval is not thereby accredited for export.

## Observation is not intelligence

Military and intelligence practice has a distinction worth stealing without the costume. An observation is an unverified claim. Intelligence is evaluated information supported by evidence. Inspectors supply evidence. They must not become implicit authorities.

An inspector that can both report a finding and silently upgrade an asset's classification has been given two jobs that should not share a badge. The same is true of an agent that discovers a PDF, decides it looks official, and writes "verified source" into the mission notes. The note is an observation. It is not intelligence, and it is not an accreditation.

Zero implicit trust is the standing rule. Registration, discovery and authentication do not automatically confer trust or permissions. The trusted computing base should stay small. Agents, models, external platforms and inspectors are not inherently trustworthy. Authentication does not establish benevolence or factual truth. A signed inspector report can still be wrong. It is still only evidence. Signing tells you who said it. It does not tell you that the world matched the sentence.

This is the same instinct as zero trust in the NIST sense: do not treat a successful login, or a familiar network, as a standing permission to touch every resource. For agents the tempting shortcut is slightly different. The shortcut is to treat a successful *discovery* as a standing permission. The agent found it, so it must be usable.

## Reconnaissance, quarantine, then a use

Protected interactions consider the resource's identity, classification, provenance and permitted uses. Discovery leads to controlled reconnaissance, inspection and possibly quarantine, rather than automatic accreditation.

A financial-research scene is enough. Work begins with public filings and accredited internal data. The agent's job is to draft a note on a listed company. Halfway through, a search returns a site that was not in the original set: a broker commentary, a leaked memo, a new data vendor with a helpful API. Someone requests reconnaissance clearance. Approval may require inspection, quarantine, and limits on onward transmission. Unknown is a state, not a temporary inconvenience on the way to full access.

Quarantine is not a metaphor for "we'll look at it later while the agent keeps using it". If the source is unknown, the run that found it should not be able to fold the contents into a summary that later tools treat as accredited. The planner can be told that an unfamiliar source exists. That is different from letting the planner ingest it.

Accreditation should have its own lifecycle. Sharing the run's state machine is how a mission abort accidentally looks like an asset revocation, or the reverse. A sortie can be grounded while an asset remains accredited for other runs. An asset can lose accreditation while the run that discovered it is still commissioned. Those are different facts, and an incident review needs both.

Provenance matters because two documents with the same title are not the same asset. Who issued it, when, under what classification, with what permitted uses. Without that, "the agent read a PDF" is not an auditable sentence. The PDF that arrived from the company registrar is not the PDF that arrived as an attachment in a retrieved email. If the journal only records a filename, retrospective evaluation is guesswork.

## Derived information keeps its restrictions

Information-flow control is the unfashionable half of agent security. Everyone talks about tool allow-lists. Fewer people talk about what happens after the agent has seen the file and written a summary, an embedding, a slide, a CSV.

Bell and LaPadula, in the 1970s, formalised a simple multilevel instinct: you may not write classified material down into a less classified container, and you may not read above your clearance. The lattice details are more than an executive needs. The instinct is not. Derived information retains applicable restrictions unless an authorised declassification process changes them.

A summary written by an agent is still a derived artefact. So is an embedding, a slide, a CSV extracted "just for the planner", a vector index built so the next run can retrieve the interesting paragraphs. If the source was restricted, the derivative does not become public because the prose is shorter. Downstream tools that treat agent output as freshly originated data are how restrictions evaporate without anyone deciding to declassify.

The practical failure looks ordinary. An agent is allowed to read a restricted customer file in order to answer an internal question. It writes a three-paragraph summary. A later agent, commissioned for a different mission, retrieves that summary because it sits in a shared notes store with no inherited label. The second agent never "read the file". It still disclosed the file. If derived artefacts do not keep their restrictions, the first grant has become a laundering step.

Lineage of artefacts matters, because retrospective evaluation has to know which restrictions applied at the time, not which restrictions apply now after someone cleaned up the labels. Yesterday's summary may have been lawful under yesterday's passport. Today's reclassification does not rewrite yesterday. It does change what may happen next.

## Plaintext does not care about metadata

Restrictions remain requirements. Claims of containment require identified resource, runtime and egress boundaries. Metadata alone does not contain plaintext released to an uncontrolled runtime. If a mission needs confidentiality, it must require suitable controls or refuse the release. That does not force the control plane to own the runtime. It does force honesty about what "the agent was not allowed to see" actually means after the bytes have left.

This is the uncomfortable sentence in any runtime-independent design. You can keep the security plane outside the agent framework. You cannot keep a secret inside a runtime that is allowed to print it, email it, or paste it into another tool. Classification on a passport is a requirement. It is not a physical barrier. If the bytes go to a process you do not control, the remaining protection is whatever that process and its egress actually enforce.

Revoking a use does not undo information already disclosed. That is the same shape as revocation of authority: future acceptance stops; completed effects are recorded, not rewritten. Taking the source off the allow-list at 16:00 does not unsay the quotation that left at 14:10. The journal should record both facts. Pretending the later revoke repaired the earlier disclosure is how incident reports become fiction.

## Hazards feed the clearance loop

Hazards, evidence, inspector findings and reclassification are inputs to continuous clearance. An asset that was accredited for a narrow research use and then reclassified is not a documentation update. It is a reason to reassess the runs that can still reach it.

The previous article argued that clearance is a loop rather than a morning badge. Assets are half of what that loop has to watch. A loop that only watches the agent — heartbeats, tool errors, credential age — will miss the case where the agent is behaving and the world it is touching has changed. Reclassification, a failed inspection, a newly discovered restriction on a derived artefact: those are observations for the security loop, not colour for the planner's narrative.

Open details remain: passport schema, provenance evidence, issuer trust, accreditation scope and expiry, classification lattices, combination of inherited restrictions, declassification powers, caching. Those are specification gaps. The design rule is already clear enough to argue about: do not let an agent promote a newly found resource into the trusted set by successfully calling it once.

The next confusion is economic rather than informational. Being allowed to use a resource is not the same as being given a share of it.

---

**Previous:** [Clearance is a loop](https://thanos.github.io/articles/2026-12-21-taxiarch-04-clearance-is-a-loop/)

**Read next:** [May is not have](https://thanos.github.io/articles/2026-12-21-taxiarch-06-may-is-not-have/)

**Series:** [Authority for autonomous agents](https://thanos.github.io/series/taxiarch/)
