# Verification: systolic finance article

The delivered Livebook's Elixir cells were executed in order using ex_systolic
0.3.0. Alpha finished with 10,100 shares and $20,050 P&L, Beta with −5,000 shares
and −$10,000 P&L, and Gamma with 20,000 shares and $40,000 P&L. Portfolio P&L was
$50,050. Both execution backends produced equal final states and normalized traces.

`financial-trace.json` contains the real six-tick export. The JavaScript simulation
independently matched each recorded before/after state and output. Recorded,
simulated and imported data are labelled separately in the viewer.

The Astro site built successfully with this article. Seventeen JavaScript/DOM
checks passed, covering playback, reset, numerical inputs, trade overlap, lifecycle
signs and publication boundaries, trace validation/import, all companion links,
and the article's presence in the homepage, index, RSS and sitemap.

These were DOM-emulation checks, not visual browser tests. The original app-browser
local-file preview was blocked; visual layout, mobile rendering, assistive-technology
behaviour and real browser download UI have not been verified. See the repository's
`docs/systolic-finance.md` and `scripts/test-systolic-article.cjs` for reproduction.

This is fictional educational financial computation, not a production accounting
engine or measured performance benchmark. Notebook cells were executed as an
Elixir script, not through the Livebook UI.
