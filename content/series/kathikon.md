---
title: "Kathikon"
description: "Nine articles on building a durable job queue on Mnesia and OTP, and where it falls short of Oban."
date: 2026-11-27
tags:
  - Kathikon
  - Elixir
  - OTP
  - Mnesia
  - job queues
  - Oban
draft: false
authors:
  - Thanos Vassilakis
---

Kathikon is a BEAM-native durable job queue on Mnesia and OTP. It is not an Oban clone, and it does not need PostgreSQL, Redis, or a broker. These articles explain how it is designed, where it is weaker than Oban, and what would have to change before I would run it in production.

The series:

1. Design a durable job queue
2. Where do the jobs live?
3. Claiming work without running it twice
4. Time is the hard part
5. When the node dies
6. Ingesting a million jobs
7. Uniqueness is a concurrency problem
8. Testing a queue: the bugs CI found
9. Running it, and when not to
