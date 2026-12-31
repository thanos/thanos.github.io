---
title: "Beyond Matrix Multiplication: Scenario P&L with Systolic Computing"
description: "Revalue a fixed portfolio across market scenarios, inspect a systolic pipeline, and run a verified Elixir Livebook. Clear assumptions, attribution and execution trade-offs."
date: 2026-12-30
tags:
  - Elixir
  - ex_systolic
  - systolic computing
  - scenario analysis
  - financial systems
authors:
  - Thanos Vassilakis
draft: false
---

[Download Livebook](/interactive/systolic-finance/financial-systolic.livemd) · [Raw Markdown](/interactive/systolic-finance/article.md) · [Runtime trace](/interactive/systolic-finance/financial-trace.json) · [Standalone interactive HTML](/interactive/systolic-finance/standalone.html)

<link rel="stylesheet" href="/interactive/systolic-finance/exhibits.css">

<noscript>The narrative and downloads work without JavaScript. Enable JavaScript for the annotated SVG exhibits and playback.</noscript>

A portfolio is a snapshot. A risk calculation asks what that snapshot would be worth in many different markets.

Suppose we freeze today's positions and prices, then apply a collection of market scenarios. Under one, equities fall together. Under another, one name rallies while another falls. We need a P&L for each book in each scenario, and a portfolio total for each scenario. The scenarios are alternative worlds, not a sequence of trades.

This is the calculation at the heart of historical-simulation market-risk analysis and many stress tests: apply risk-factor changes to current holdings and compare each resulting value with the same base valuation. Historical simulation uses observed changes, rather than the portfolio's actual historical trading P&L. [The Reserve Bank of Australia's explanation](https://www.rba.gov.au/publications/rdp/1997/9708/value-at-risk.html) makes this distinction concrete.

The workload has a useful regularity. Positions are reused across scenarios; each scenario requires contributions from many positions; contributions must reach the right result. That makes it a worthwhile setting for exploring systolic execution. It also gives us a clear baseline against which to judge it.

## 1. What moves, and what stays put?

A systolic array connects small processing elements, or PEs, by links. Each PE reads its inputs, computes using local state, then forwards its output. With one-tick links, a neighbour consumes that output on the next logical tick. Several stages can work on different inputs at the same time.

For this example, a PE holds one fixed equity position and its base price. A scenario packet moves through a row of PEs. Each PE reads the shock for its instrument, computes its contribution to scenario P&L, and adds that contribution to the packet's running subtotal.

<section class="systolic-exhibit exhibit" id="classic" aria-label="Interactive classic exhibit"></section>

The familiar matrix-multiplication array also reuses local state and moves values between neighbours. Our packet pipeline uses the same principles, but gives the moving value a financial meaning: a subtotal for one identified scenario. A subtotal never carries over into the next scenario.

A logical tick is a scheduling boundary, not a millisecond. The software simulator gives us explicit propagation and reproducible traces. It does not acquire the physical locality or efficiency of a custom hardware array simply by arranging PEs in a grid.

## 2. Establish the financial contract first

We use three fictional USD cash equities and two books. Each instrument is its own directly shocked price factor. There is no fitted factor model hidden inside the example.

| Instrument | Base price | Alpha shares | Beta shares | Net shares |
| --- | --- | --- | --- | --- |
| Aster | $100 | 1,000 | −400 | 600 |
| Birch | $80 | −500 | 800 | 300 |
| Cedar | $50 | 200 | −100 | 100 |

Alpha's signed equity value is $70,000; Beta's is $19,000; together they are $89,000. These are signed holdings values, not the books' complete NAVs or invested capital. We report dollar changes rather than dividing by those net values to produce returns.

The calculation has these explicit assumptions:

- **Frozen holdings and marks.** Every scenario starts from the same quantities and base prices. There is no trading or rebalancing between scenarios.
- **Relative equity-price shocks.** A −5% shock takes Aster from $100 to $95. The price inputs are not yield changes or absolute dollar moves.
- **Price-shock P&L only.** Think of one-day-sized market moves, with financing, borrow charges, dividends, fees and other carry set to zero. This is not a complete forecast of tomorrow's accounting P&L.
- **One currency.** All instruments and results are USD. Unchanged cash cancels in the before/after comparison. FX risk is absent.
- **Linear instruments.** Signed quantity times price is exact valuation for these holdings under the stated assumptions. There are no options or other nonlinear payoffs.
- **Explicit precision.** The notebook uses integer cents and whole shares. Its chosen shocks produce exact cents; it rejects a sub-cent mark rather than choosing an unstated rounding convention.

<section class="systolic-exhibit exhibit" id="dependency" aria-label="Interactive dependency exhibit"></section>

The run binds a position snapshot, a base-market snapshot, a scenario set and a calculation rule. If one changes during processing, we must create another run or deliberately invalidate affected results. A clock cannot manufacture a consistent snapshot from inconsistent inputs.

## 3. Scenarios are complete market states

Our five sample vectors and one stress vector are **synthetic teaching data**. They are not downloaded historical observations, calibrated probabilities or a sufficient VaR sample.

| Scenario | Aster move | Birch move | Cedar move | Role |
| --- | --- | --- | --- | --- |
| S01 | −5% | −3% | +2% | Synthetic sample |
| S02 | +2% | +1% | −4% | Synthetic sample |
| S03 | −10% | −8% | −6% | Synthetic sample |
| S04 | +4% | −2% | +3% | Synthetic sample |
| S05 | −2% | +5% | −1% | Synthetic sample |
| T01 | −20% | −10% | −15% | Hypothetical stress |

In a historical implementation, a vector would normally preserve the joint moves observed over one chosen historical interval. Taking Aster's worst day, Birch's worst day and Cedar's worst day independently creates a different, constructed scenario; it does not preserve the historical observation. Data adjustments, missing prices, proxy selection and the observation horizon require policy and validation.

<section class="systolic-exhibit exhibit" id="valuation" aria-label="Interactive valuation exhibit"></section>

Choose a scenario to see every position contribution. The portfolio total for S01 is a $3,620 loss. For S02 it is a $1,240 gain. These results are not added together: each answers a separate question about the same starting portfolio.

T01 is deliberately kept outside the five-point sample. It is an individually specified stress test. We have assigned it no probability and do not quietly insert it into a historical loss distribution.

## 4. Lay out the computation

Our array has two rows and three columns. Alpha occupies one row; Beta the other. The columns hold Aster, Birch and Cedar positions. Each row receives its own copy of a scenario packet, initially carrying a zero subtotal and the same snapshot identifier.

At tick 0, Aster processes S01. At tick 1, Birch processes S01 while Aster processes S02. At tick 2, Cedar finishes S01, Birch processes S02 and Aster processes S03. Both books' S01 results are then available to an external portfolio collector.

<section class="systolic-exhibit exhibit" id="pipeline" aria-label="Interactive pipeline exhibit"></section>

The packet retains its scenario ID throughout. At a single tick, different columns usually represent different scenarios. Summing whichever values happen to be visible across the grid would therefore mix alternative worlds. Only completed book results with matching scenario and snapshot identifiers belong together.

The exhibit can withhold Beta's last-column delivery from the collector. Alpha's result is still valid, but the portfolio result remains pending. Restoring Beta allows publication. This illustrates a completeness check; it is not a claim that a clock provides durable, exactly-once delivery.

## 5. Follow one scenario, without the algebra

Take S01: Aster falls 5%, Birch falls 3%, and Cedar rises 2%. Start with Alpha.

**Aster goes from $100 to $95.** Alpha still owns 1,000 shares. Their value falls from $100,000 to $95,000: a **$5,000 loss**. The first PE sends forward a subtotal of −$5,000.

**Birch goes from $80 to $77.60.** Alpha is short 500 shares. The signed value changes from −$40,000 to −$38,800. The liability represented by the short has become smaller: a **$1,200 gain**. The subtotal is now −$3,800.

**Cedar goes from $50 to $51.** Alpha's 200 shares gain **$200**. Its completed scenario result is a **$3,600 loss**. The signed equity holding is now worth $66,400, compared with $70,000 at the base snapshot.

<section class="systolic-exhibit exhibit" id="story" aria-label="Interactive story exhibit"></section>

Beta contributes a $2,000 gain on its Aster short, a $1,920 loss on its Birch long and a $100 loss on its Cedar short. Its net loss is $20. The collector combines Alpha's −$3,600 with Beta's −$20 to obtain **−$3,620** for S01.

Nothing was bought or sold. There is no trade cash leg and no realized/unrealized split to infer. This is a comparison of the same holdings at two sets of prices. Each position's contribution and the complete book revaluation give the same answer.

## 6. From scenario P&Ls to a loss distribution

Scenario valuation produces a vector of P&Ls. A risk statistic is a subsequent calculation on a selected set of those results. For a loss convention, a negative P&L becomes a positive loss; a positive P&L becomes a negative loss.

The five sample losses, ordered from smallest to largest, are **−$2,070, −$1,240, $50, $3,620 and $8,220**. For an explicit nearest-rank convention, an 80th-percentile illustration selects rank 4 of 5: **$3,620**. At 95%, the same convention selects the largest observation, $8,220.

<section class="systolic-exhibit exhibit" id="quantile" aria-label="Interactive quantile exhibit"></section>

This is a demonstration of ordering and quantile selection, not a usable 80% or 95% VaR estimate. Five invented observations cannot support such a risk claim. A real historical simulation needs a defined sample window, horizon, weighting and quantile convention, plus data quality checks, validation and backtesting. Historical outcomes also do not bound future losses.

The T01 stress loss is **$15,150**, reported separately. It is neither the next day after S05 nor an automatically weighted extra sample observation. Expected shortfall would require its own explicit tail convention and adequate data; we do not estimate it here.

## 7. What systolic execution actually contributes

The useful properties are concrete. Each PE retains position data across packets. Neighbour links make intermediate movement explicit. Scenario processing overlaps across stages. The fixed schedule gives us a straightforward account of when each result can appear and a trace of how it was formed.

For six scenarios and three valuation stages, a lane runs for eight ticks including fill and drain. Its first result appears after the third computation, labelled tick 2 because ticks start at zero. Once full, it can complete one scenario per tick under the model's one-packet-per-stage assumption.

<section class="systolic-exhibit exhibit" id="scale" aria-label="Interactive scale exhibit"></section>

The array still performs **36 position valuations**: two books, three instruments and six scenarios. A direct reference loop performs the same financial work. The model's tick count is not elapsed time, and executing all PEs inside a simulator costs work even when some are idle.

For this particular portfolio, book-by-instrument exposures multiplied by instrument-by-scenario returns form an ordinary matrix calculation. If only portfolio totals are needed, we can first net quantities by instrument and perform 18 valuations. That exact simplification follows from linear equity valuation and the requested output granularity, not from using a systolic array. One net quantity across different instruments would be meaningless.

A vectorized implementation, matrix library or scenario-parallel worker pool is therefore a serious baseline. The systolic form may be useful when repeated local work and bounded communication suit the workload, or when explicit scheduling and observability matter. Any speed, memory or data-movement advantage must be measured against an equally optimized alternative.

The packet format here carries the complete three-factor vector and an expanding list of audit contributions. That makes the explanation inspectable but incurs copying and storage overhead. Production designs might stream only required factors and send attribution to a separate sink. The BEAM implementation and its partitioned backend are software execution strategies, not evidence of hardware cache locality.

## 8. Where the model stops being regular

Cash equities make the financial calculation transparent. Adding options is not a matter of changing the quantity column: their prices depend on additional inputs and a valuation model. A shock may need to affect an entire volatility surface or yield curve. Large shocks can make first-order sensitivity approximations inappropriate; full revaluation and approximation error need consideration. [MSCI's risk-management guide](https://www.msci.com/resources/research/technical_documentation/RMGuide.pdf) discusses this distinction.

Different pricing functions also have different costs. A single slow stage can limit a synchronous pipeline. A production design may group similar instruments, tile work, cache reusable scenario inputs or use asynchronous orchestration around smaller clocked arrays. Those are design choices to test, not benefits established by this six-PE notebook.

Versioned inputs, missing-factor handling, bounded queues, recovery and idempotent collection remain essential. The collector must distinguish an incomplete scenario from a legitimate zero P&L. It must not publish the same book twice after a retry, or combine a result from yesterday's snapshot with one from today's.

## 9. Explain the result before accelerating it

A useful answer to “Why did this scenario lose money?” includes the scenario definition, position and market versions, pricing rule and contribution by book and instrument. A trace should make those inputs inspectable rather than simply showing an unexplained total.

The notebook's position state is immutable during the run, apart from its last processed packet retained for inspection. Each packet names its book, scenario and snapshot. An independent reference calculation revalues complete holdings directly, and assertions compare those answers with the array's outputs.

We also test completion checks and reject inconsistent packets. This is stronger evidence than reproducing the same formula in two drawing functions. It is still a test of the stated scenario and model, not proof that source positions or market data are correct.

## 10. Run the array in Elixir

The companion Livebook pins **ex_systolic 0.3.0**. Its processing element implements `init/1` and `step/4`. Initialization installs the book, instrument, signed quantity and base price. A step consumes a scenario packet, computes a contribution, and emits the updated packet to the east.

```elixir
array = Array.new(rows: 2, cols: 3)
  |> Array.fill(ScenarioArticle.PE, configs)
  |> Array.connect(:west_to_east)
  |> Array.input(:west, streams)
  |> Array.trace(true)
result = Clock.run(array, ticks: length(scenarios) + 2)
```

<section class="systolic-exhibit exhibit" id="runtime" aria-label="Interactive runtime exhibit"></section>

Recorded mode replays an export produced by executing the supplied notebook's code with the published library. Simulation mode independently computes the same schedule in JavaScript. Imported mode identifies user-supplied runtime data; its declared origin is not authenticated. No Elixir runs inside the browser.

| Scenario | Alpha P&L | Beta P&L | Portfolio P&L |
| --- | --- | --- | --- |
| S01 | −$3,600 | −$20 | −$3,620 |
| S02 | $1,200 | $40 | $1,240 |
| S03 | −$7,400 | −$820 | −$8,220 |
| S04 | $5,100 | −$3,030 | $2,070 |
| S05 | −$4,100 | $4,050 | −$50 |
| T01 | −$17,500 | $2,350 | −$15,150 |

Both the interpreted and partitioned backends are run from the same initial array. The notebook compares their final PE states and normalized traces, checks every book against direct revaluation, counts all 36 active valuations, and verifies the first completion at tick 2. A small run establishes correctness for this example, not a throughput benchmark.

## 11. Explore the example

Download **financial-systolic.livemd**, open it in Livebook and evaluate the cells in order. The first run may download dependencies. The final cell writes **financial-trace.json** into the runtime's working directory. Load that export into the article's runtime viewer to examine your own run.

Change a signed quantity or a scenario vector, then update the deliberately fixed expected-result assertions. Preserve the two-book, three-instrument, six-scenario layout for this viewer. Try zero shocks, a missing book result or a mismatched snapshot identifier. Predict what should happen before checking the trace.

The downloadable standalone HTML contains the narrative, diagrams, recorded trace and companion downloads in one offline file. The native site edition uses the site's normal layout with the same exhibits. Raw Markdown remains available for editing and reuse.

Scenario P&L supplies a real computational shape: repeated valuations of a fixed snapshot under many alternative markets. Systolic execution supplies a particular way to organize those valuations. Keeping those two ideas separate makes the experiment more useful. We can inspect the financial answer, understand its movement through the array, and ask honestly whether that execution strategy earns its cost.

## Sources and verification

- [RBA: historical simulation and current holdings](https://www.rba.gov.au/publications/rdp/1997/9708/value-at-risk.html)
- [MSCI: Risk Management, a Practical Guide](https://www.msci.com/resources/research/technical_documentation/RMGuide.pdf)
- [Published ex_systolic 0.3.0](https://hex.pm/packages/ex_systolic/0.3.0)
- [ex_systolic source](https://github.com/AnimaLogica/ex_systolic)
- [Livebook](https://livebook.dev/)

All securities, quantities and scenarios here are fictional. The accompanying verification report distinguishes executed notebook code, simulated diagrams, automated checks and visual inspection. No production-risk or performance claim is made.

[Verification report](/interactive/systolic-finance/VERIFY.md)

<script defer src="/interactive/systolic-finance/exhibits.js"></script>
