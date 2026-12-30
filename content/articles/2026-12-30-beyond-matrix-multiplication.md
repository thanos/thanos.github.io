---
title: "Beyond Matrix Multiplication: Systolic Computing for Real-Time Financial Systems"
description: "An interactive exploration of incremental financial computation: local state, moving changes, intuitive P&L examples, and a working Elixir ex_systolic Livebook."
date: 2026-12-30
tags:
  - Elixir
  - ex_systolic
  - systolic computing
  - incremental computation
  - financial systems
authors:
  - Thanos Vassilakis
draft: false
---

[Download Livebook](/interactive/systolic-finance/financial-systolic.livemd) · [Raw Markdown](/interactive/systolic-finance/article.md) · [Runtime trace](/interactive/systolic-finance/financial-trace.json) · [Standalone interactive HTML](/interactive/systolic-finance/standalone.html)

<link rel="stylesheet" href="/interactive/systolic-finance/exhibits.css">

<noscript>The article is readable without JavaScript. Enable it for the annotated SVG exhibits and playback controls; all companion downloads above remain available.</noscript>

An interactive exploration of local state, moving changes and explainable financial computation with Elixir and ex_systolic.

This article uses fictional books and a fictional equity, Aster. All amounts are illustrative US dollars. Browser exhibits are simulations unless explicitly labelled as recorded runtime traces. They are neither market data nor performance benchmarks.

## The problem with moving data to computation

Financial systems process a continuous stream of change: trades, prices, corrections and lifecycle events. Each can affect positions, cash, valuation and profit and loss (P&L). A batch-oriented implementation often retrieves history, rebuilds state, calculates results and writes them back. Repeating that work can become more expensive than the arithmetic itself.

What if computational elements retained the state they needed, and changes travelled through them instead? That question connects financial software to an idea usually associated with hardware: systolic computation. It is an architectural experiment, not a claim that every financial workload belongs in an array.

## 1. What is a systolic system?

A systolic array is a regular network of processing elements, or PEs. Each PE reads its inputs, changes its local state and forwards values to its neighbours. A shared logical rhythm governs when values become visible. An output produced by one PE during a tick is consumed by its neighbour on a later tick; the examples here use one-tick links.

Matrix multiplication is the familiar example. A number travels horizontally, another vertically, and a PE multiplies the pair and adds the result to its own accumulator. Inputs must be staggered so matching pairs meet. The state stays local while values move through the array.

The first exhibit multiplies two small matrices: A has rows [1, 2] and [3, 4]; B has rows [5, 6] and [7, 8]. The final result has rows [19, 22] and [43, 50]. Step through the wavefront to see each multiplication, rather than treating the grid as a decorative animation.

<section class="systolic-exhibit exhibit" id="classic" aria-label="Interactive classic exhibit"></section>

The architectural ideas are locality, regular communication and overlapping work. A software simulator makes those ideas inspectable. It does not inherit the speed or energy efficiency of dedicated hardware merely by using the same vocabulary.

## 2. A financial system as a computational graph

For our fictional platform, a trade changes quantity and creates a cash obligation. A price update changes valuation without changing quantity. Valuation and cash feed economic value, whose movement from an opening baseline is our simplified P&L.

These dependencies form a directed graph. A price can fan out to many books, and several inputs can converge on one result. Making the graph explicit lets an engine identify affected state instead of rediscovering it through repeated queries.

<section class="systolic-exhibit exhibit" id="dependency" aria-label="Interactive dependency exhibit"></section>

Select a price update, a trade or a lifecycle event. Highlighted paths show the affected dependencies, not an actual runtime schedule. A graph expresses what depends on what; a systolic arrangement chooses how a suitable regular part of that work is executed. They are related ideas, not synonyms.

## 3. One price change, three books

Three books hold Aster at an opening mark of $200. Alpha owns 10,000 shares, Beta is short 5,000, and Gamma owns 20,000. Their signed market values are $2,000,000, −$1,000,000 and $4,000,000. Net exposure is 25,000 shares, worth $5,000,000.

When the price rises to $201, each held share gains $1 of value. Alpha gains $10,000, Beta loses $5,000 and Gamma gains $20,000. Together they gain $25,000. The short position is deliberately included: a higher price makes its signed value more negative.

<section class="systolic-exhibit exhibit" id="valuation" aria-label="Interactive valuation exhibit"></section>

For this price-only event, the existing quantity and the change in price are enough. No trade history or cost-basis calculation is needed. The exhibit reports change from the $200 opening mark, not a fresh gain on every slider movement. Moving the slider back to $200 restores zero P&L.

## 4. Turn regular work into a pipeline

Picture a lane for each book and instrument. A conceptual lane validates an event, updates position and cash, values the holding, then publishes P&L. While one trade is being valued, another can be updating a position. Pipeline throughput and the latency of a single event are different things.

<section class="systolic-exhibit exhibit" id="pipeline" aria-label="Interactive pipeline exhibit"></section>

Inject up to three trades, then advance the clock. Each token moves one stage per tick, with no same-tick leap to the next PE. The first toy trade buys 100 shares at the $201 market mark, so its immediate marked P&L is zero. Later trades deliberately use different execution prices so cash and valuation can be compared.

This four-stage exhibit explains overlap. The executable notebook uses a smaller, two-stage implementation: one PE owns quantity, mark and cash; its neighbour accumulates economic-value changes. Portfolio summation is a separate reduction. Neither design gives the entire firm a single global clock.

## 5. Follow the money: a before-and-after story

Forget the algebra for a moment. Imagine a small demonstration book opening with **100 shares worth $20 each**. Its opening holding is worth **$2,000**. We track cash movements from that point, starting at zero; we are not claiming those shares were acquired for free.

**First, the price rises to $21.** The same 100 shares are now worth $2,100. No shares have been bought or sold, and no cash has moved. The book is $100 better off than at the opening.

**Next, buy 10 more shares for $21 each.** The holding grows to 110 shares worth $2,310. But buying them costs $210. Put the shares and the cash movement side by side: $2,310 of shares, less $210 paid, leaves $2,100 of economic value. The purchase itself has created no profit. The gain since opening is still $100.

**Finally, the market reaches $22.** All 110 shares now participate in the next $1 rise. The holding is worth $2,420; the $210 cash outflow is unchanged. Economic value is $2,210, which is **$210 above the opening baseline**. The first hundred shares gained $200 in total; the ten new shares gained $10.

<section class="systolic-exhibit exhibit" id="story" aria-label="Interactive story exhibit"></section>

The exhibit lets you change the purchase price while keeping the market marks fixed. Buy those ten shares at $21.50 instead, and you pay $215. At the $21 mark the new shares are immediately worth $5 less than you paid; final profit at $22 becomes $205. Execution price determines cash paid. Market price determines current value. They are not interchangeable.

If a purchase and a price change arrive together, use a defined event order or a coherent before/after state. The new ten shares also participate in subsequent price changes; valuing only the old hundred would miss their $10 gain in the last step. A PE can compare its complete local state before and after each event without rebuilding history.

Our model uses one currency and excludes fees, financing, dividends and external deposits or withdrawals. Cash is a trade obligation ledger, not proof of settlement. We report total marked economic change, not separate realized and unrealized accounting P&L. FIFO lots and retrospective corrections need more state and explicit ordering.

## 6. Options expiry: when one event becomes many

Now suppose a book holds ten long call contracts, each covering 100 shares, with a $100 strike. The underlying is marked at $120. In this fictional example, a confirmed full physical exercise closes ten option contracts, creates 1,000 shares and creates a $100,000 cash payment obligation.

At expiry, assuming the option is marked at intrinsic value, the option was worth $20,000. After exercise, $120,000 of stock less the $100,000 cash obligation is still $20,000. Exercise has transformed the holding; it has not created a fresh $20,000 profit.

<section class="systolic-exhibit exhibit" id="expiry" aria-label="Interactive expiry exhibit"></section>

Choose call or put and a long or short position to inspect the signed movements. A short position uses confirmed assignment rather than a prediction. This teaching exhibit offers two explicit scenarios: all contracts are confirmed exercised/assigned, or all expire without exercise. It does not infer a clearing instruction from the closing price. Real contracts can involve partial exercise, adjusted deliverables and other settlement terms.

The staged playback exposes a consistency hazard. Publishing after only the option closure would show an apparent loss before the stock and cash legs arrived. Group all related effects under one lifecycle identifier and publish only a complete epoch. The preview keeps the last committed value visible until all three legs are ready. A tick or an epoch label alone is not an atomic commit protocol.

## 7. Where the work is saved

Consider one million historical trades already aggregated into 1,000 book-level positions in the affected instrument. A simple price update could revisit all one million trades, revalue the 1,000 positions, or compute one net portfolio value from a maintained total quantity.

<section class="systolic-exhibit exhibit" id="scale" aria-label="Interactive scale exhibit"></section>

These counts describe different work and output granularity. One net calculation cannot also provide 1,000 independently reported book values. Counts omit input lookup, aggregation maintenance, fan-out, scheduling, persistence and reconciliation. The plot is a workload illustration with a logarithmic bar length, not measured speedup.

Dependency tracking avoids unrelated data. Incremental computation avoids rebuilding unchanged state. Systolic execution organizes local work and communication. The first two benefits can exist in an ordinary event-driven engine; systolic layout must earn its place through measurements on a representative workload.

## 8. Make each answer explainable

A useful financial result needs a trail: which event, instrument version, price, opening snapshot and calculation rule produced it? An explicit graph gives that trail a structure, but lineage still has to be recorded.

Store stable event identifiers, effective and arrival times, input versions and rule versions. Record state transitions at useful boundaries and reconcile against an independent calculation. For corrections, retain enough information to reverse or replay affected state. A trace of arithmetic alone does not establish that the business inputs were complete or correct.

The runtime viewer below exposes each PE's inputs, outputs and before/after state. It is deliberately separate from the conceptual diagrams. Being able to replay an illustration is not the same as observing a real library execution.

## 9. Clocked islands in an asynchronous world

Trade arrivals are irregular. Some instruments are quiet; others dominate the workload. Corporate actions fan out unevenly, corrections arrive late and market-data rates vary. Forcing all of that into global lockstep would introduce avoidable waiting.

A practical design can use asynchronous ingestion, validation and routing around small clocked computational islands. Route events by ownership, preserve required order within a lane, apply backpressure when capacity is exhausted, and publish versioned outputs at explicit completion boundaries. Unrelated islands can progress independently.

The outer graph determines what needs updating. The inner array specifies how selected regular computations advance. Failure recovery, durable checkpoints and idempotent event handling remain system responsibilities. Deterministic local arithmetic is a useful component of replay, not an end-to-end guarantee by itself.

## 10. Run the idea with Elixir and ex_systolic

The companion Livebook pins **ex_systolic 0.3.0** and builds a three-row, two-column array. Each row represents Alpha, Beta or Gamma. The first PE retains quantity, mark and cash; the second accumulates changes in marked economic value. Money is represented in integer cents and quantities in whole shares.

The ordered inputs are: mark Aster at $201; buy 100 shares for Alpha at $201.50; mark all books at $202. The first price increase produces $25,000 of portfolio P&L. Alpha's purchase costs $50 more than its current marked value. The last price increase adds $25,100 because the portfolio now holds 100 extra shares. Final P&L is **$50,050**.

| Book | Final quantity | P&L since opening |
| --- | --- | --- |
| Alpha | 10,100 | $20,050 |
| Beta | −5,000 | −$10,000 |
| Gamma | 20,000 | $40,000 |
| Portfolio | 25,100 | $50,050 |

The high-level wiring is compact; the notebook supplies the complete FinancialPE module, configurations, event streams, assertions and trace exporter.

```elixir
array = Array.new(rows: 3, cols: 2)
  |> Array.fill(Article.FinancialPE, configs)
  |> Array.connect(:west_to_east)
  |> Array.input(:west, streams)
  |> Array.trace(true)
result = Clock.run(array, ticks: 6)
```

<section class="systolic-exhibit exhibit" id="runtime" aria-label="Interactive runtime exhibit"></section>

The embedded recorded mode comes from executing the supplied notebook's code against the published package. The browser only replays those records. Simulation mode independently reproduces the same teaching scenario in JavaScript. Imported JSON is labelled as user-supplied runtime data; its declared origin is not independently authenticated.

Ticks are zero-based. After tick 0 the position PE has seen $201, but the P&L PE has not yet consumed its delta. After tick 1 the $25,000 opening price gain is visible downstream. After tick 2 the Alpha trade's $50 loss is visible. After tick 3 the last price update has drained into P&L, reaching $50,050. Ticks 4 and 5 leave those results unchanged.

The notebook also runs the partitioned backend and compares final PE states and normalized traces. This checks equivalence for this scenario; it does not prove equivalence for every possible input or demonstrate a performance advantage. Version 0.3.0 also provides an incremental graph API; this article deliberately uses Array and Clock to explore the clocked model.

## 11. Explore, adapt and publish

Open **financial-systolic.livemd** in Livebook and evaluate its cells in order. The first run downloads pinned dependencies. The final code cell writes **financial-trace.json** in the notebook runtime's working directory; download that file from your runtime and load it into the article's runtime viewer to examine your own run.

The raw Markdown preserves the whole narrative, worked numbers and exhibit descriptions. Its exhibit markers identify where the HTML adds live diagrams. The HTML embeds its styles, scripts, reference trace and downloadable notebook and Markdown, so it works offline as a single file. The companion files are also available through the download links at the top of this article. No build step or external JavaScript library is required.

Systolic computing offers a disciplined way to ask where state lives, when a change becomes visible and how local work composes into a result. Financial computation makes those questions tangible. The interesting outcome is not simply a faster calculation, but a design whose movement of state can be inspected, tested and explained.

## Sources and implementation notes

Library details were checked against the published 0.3.0 package source. These resources describe the API and its execution model:

- [ex_systolic 0.3.0 on Hex](https://hex.pm/packages/ex_systolic/0.3.0)
- [Library source and documentation](https://github.com/AnimaLogica/ex_systolic)
- [ex_systolic documentation](https://ex-systolic.hexdocs.pm/)
- [Livebook](https://livebook.dev/)

All financial examples and count comparisons are teaching constructions. The [verification report](/interactive/systolic-finance/VERIFY.md) states exactly what was executed and what remains outside the checks.

<script defer src="/interactive/systolic-finance/exhibits.js"></script>
