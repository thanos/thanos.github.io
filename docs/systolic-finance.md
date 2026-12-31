# Scenario P&L article

The published URL remains `/articles/2026-12-30-beyond-matrix-multiplication/`.
The original publication date is retained. The revised title, description and tags
now describe scenario P&L. Existing Astro layouts and deployment are unchanged.

## Single source and regeneration

Edit `public/interactive/systolic-finance/article.md` for prose,
`financial-systolic.livemd` for executable notebook code, and `exhibits.css`
for scoped diagram styles. JavaScript source is
`scripts/systolic-finance/exhibits.source.js`; standalone page styling is
`scripts/systolic-finance/styles.css`.

After an intentional change to notebook inputs, run its cells, update fixed
expected assertions, and replace `financial-trace.json` with the actual new export.
The browser viewer accepts the notebook's two-book, three-instrument, six-scenario
layout: five synthetic sample scenarios and one separately labelled stress.

Regenerate every edition and embedded download with:

```sh
python3 scripts/build-systolic-article.py
npm run build
```

The generator updates the native Markdown article, public `exhibits.js`, and
`standalone.html`, all from the same narrative, notebook and recorded trace.
Do not edit those generated files independently. Public asset URLs follow this
site's root base (`/`). The standalone edition is noindex and canonically points
back to the native article. No new runtime or build dependency is introduced.

## Verification

```sh
npm install --no-save --package-lock=false --ignore-scripts jsdom@26.1.0
node scripts/test-systolic-article.cjs
```

The tests evaluate the delivered JS in a DOM emulator against the generated
native article and check all eight exhibits, numeric results, packet independence,
completion rules, playback, quantile separation, trace imports and site discovery.
They do not control a browser. Public `VERIFY.md` describes the financial limits
and actual Elixir execution. No measured speedup or calibrated VaR is claimed.

The notebook computes 36 position valuations and compares every book result
with independent full revaluation. Its interpreted and partitioned backend traces
match. Scenario totals are −$3,620, $1,240, −$8,220, $2,070, −$50 and −$15,150.

## Execution semantics

Each book is a row of three stationary equity positions. A fresh packet per
scenario starts at zero subtotal and travels across the row. A host collector
requires one complete result from each book with matching scenario and snapshot
identity. The teaching collector is not a durable or exactly-once protocol.

This revision replaces the old live mark/trade/option exercise example throughout
both editions, the notebook, actual trace and interactive exhibits. It preserves
the published article path and companion download filenames.
