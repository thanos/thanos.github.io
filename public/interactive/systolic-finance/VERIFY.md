# Scenario P&L verification

## Financial calculation and actual library execution

All Elixir cells in `financial-systolic.livemd` were extracted unchanged, evaluated
in order as an Elixir script, and passed. This was not a Livebook UI session.
The run used ex_systolic 0.3.0 and Jason 1.4.4. The inputs are entirely synthetic.

Checks cover:

- Independent full revaluation for every book in all six scenarios.
- Portfolio results: S01 −$3,620; S02 $1,240; S03 −$8,220; S04 $2,070;
  S05 −$50; T01 stress −$15,150.
- Both execution backends have equal final states and normalized traces.
- All 36 position valuations occur; first completion is tick 2; last is tick 7.
- Incomplete/duplicate book sets, wrong snapshot, malformed vector and unsupported
  sub-cent price are rejected. Zero shocks produce zero P&L.
- The 80% nearest-rank illustration selects $3,620 from five sample losses,
  excluding the stress. This is a toy order statistic, not a calibrated VaR.

`financial-trace.json` is the actual run's export (8 ticks × 6 PE records).
It contains the fixed inputs, input/output packets, local states and summary.
The browser's independent simulation matches every input, output and before/after
state in those records. The viewer distinguishes actual recorded, simulated and
user-imported evidence. Import metadata is not authenticated.

## JavaScript and DOM

Sixteen standalone checks cover all eight exhibits, calculations, resets,
play/pause, speed, scenario selection, cross-scenario isolation, incomplete-result
publication, quantile selection, work counts, trace validation/import and embedded
download equality. Native-site tests also check companion links and discovery in
homepage, index, RSS and sitemap. Test results are stored with the package.

The tests use Node and jsdom 26.1.0; they do not measure performance or replace
visual browser inspection. The article requires no external JavaScript library.

## Financial and performance limits

The model is fixed-holdings price-shock P&L for three USD cash equities. Carry,
financing, borrow, dividends, fees, trading and FX are excluded. Values are signed
holdings, not complete NAV. Five synthetic sample vectors and a separate stress
are not observed history and do not support a real tail-risk estimate. The
execution still performs every position valuation; logical ticks are not timings.
The software simulator makes no hardware-locality or performance claim.
