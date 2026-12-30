# Systolic finance article integration

The article lives at `/articles/2026-12-30-beyond-matrix-multiplication/`.
Its Markdown is in `content/articles/2026-12-30-beyond-matrix-multiplication.md`.
The existing Astro collection and article layout provide the header, byline,
navigation, tags, canonical URL, structured data and discovery in the homepage,
article index, RSS and sitemap. Publication date is December 30, 2026.

Eight SVG/JavaScript exhibits appear inline. Their CSS is scoped under
`.systolic-exhibit`, so the site's narrative styles remain in charge.
The article references `public/interactive/systolic-finance/exhibits.js` and
`exhibits.css`; no framework, build dependency or deployment change is needed.
Paths follow this site's configured root base (`/`). If the site moves to a
subpath, update the article's asset URLs and standalone canonical link.

The companion Livebook, raw Markdown, actual trace and standalone HTML are
served from the same public directory. The standalone HTML uses `noindex,follow`
and points its canonical link to the native article to avoid competing editions.
The native Markdown is the publishing source; the downloadable Markdown and
standalone HTML are separately maintained snapshots.

## Verify after applying

Run the existing production build:

```sh
npm run build
```

The optional integration suite needs jsdom 26.1.0, used only for tests:

```sh
npm install --no-save --package-lock=false --ignore-scripts jsdom@26.1.0
node scripts/test-systolic-article.cjs
```

Seventeen checks cover the built article, eight exhibits, calculations, playback,
trace validation/import, companion links and discovery in generated site outputs.
It evaluates the delivered JavaScript in a DOM emulator; no remote script is fetched.
It is not a visual browser or screen-reader check.

The site was built in an isolated copy based on commit
`5672de9e2050395e1f0fbe17467e18623f7cbb84`. Build succeeded with 371 pages.
It emitted warnings about old Browserslist data and large Mermaid bundles;
this article adds neither dependency. No application or deployment files were changed.

The notebook's cells were separately executed with published ex_systolic 0.3.0;
final values and normalized traces matched between interpreted and partitioned
backends. The browser simulation matched every exported before/after state.
The article viewer labels recorded, simulated and user-imported data separately.

## Editing

- Edit the native Markdown for published prose.
- Edit `exhibits.js` for interactions and `exhibits.css` for exhibit-only presentation.
- If notebook inputs change, run it again and replace `financial-trace.json`.
  Also replace the `payload.trace` constant in `exhibits.js` and regenerate the
  standalone download from its original package sources before publishing.
- Keep the downloadable narrative and notebook consistent with intentional edits.
- Never label a hand-edited or simulated trace as a verified runtime export.

No existing source files are modified by this integration patch. Reverting its
commit removes the article and companion assets without changing the site setup.
