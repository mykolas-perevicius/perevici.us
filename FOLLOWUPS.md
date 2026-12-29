# Follow-ups (Deferred — non-content issues observed during the reconciliation pass)

Initial entries dated 2026-04-28; dead-code cleanup completed in a follow-on pass.
The three "Dead code from ..." sections that lived here previously have all been resolved
and removed from this file. Items below are still open.

Resolved 2026-12-29 and removed: missing `og:image` tags, `requestIdleCallback` fallback,
Three.js under reduced motion, background cost per frame, small accent text in the light theme,
resume typing time, terminal project listing, stocksandoptions.org repo link
(the `Stimulator` spelling is the real repo name), light-theme headings and focus rings, keyboard use of
the resume window, the "coming soon" downloads (removed until files exist), render-blocking fonts, the plain preview image,
the RIFE repo link (public, checked), Three.js (replaced by `js/background.js`), Minimize and Maximize,
blocked browser storage.

---

## Repo-internal docs with stale facts (NOT user-facing)

These markdown files live in the repo and contain fact claims that the live site no longer makes.
They could leak into search results or PR descriptions.

- **`CHANGELOG.md`** — references "LedgerLite (Distributed ledger microservice)", "Smart Recycling Bin (95% accuracy CNN)", and the old "4.6× speedup with CUDA/MPI" claim.
  - *Severity:* low. *Suggested fix:* prune the now-incorrect lines or add a "(superseded)" note.
- **`STATUS.md`** — line ~220 still asserts "4.6× GPU speedup on distributed AlexNet".
  - *Severity:* low. *Suggested fix:* drop the line or generalize.
- **`DEPLOYMENT_GUIDE.md`** — lists "UserAuthGuard, Bessemer Trust, The Coding Place, Project Innovate" and "Koala's Forge, Distributed AlexNet, etc." — no false specifics.
  - *Severity:* low. *Suggested fix:* none required; cosmetic.

## Social preview

- **`twitter:card` is still `summary`** — X shows the preview image as a small square. The line sits next to pending wording edits, so it was left alone.
  - *Severity:* low. *Suggested fix:* change it to `summary_large_image` once those edits land.
- **Internal docs may be public pages** — GitHub Pages can turn the Markdown files in this repo (`STATUS.md`, `CHANGELOG.md`, ...) into pages of the site, stale facts included. Not checked.
  - *Severity:* medium if so. *Suggested fix:* a `_config.yml` whose `exclude` list names them.

## URL / link integrity

- **Education Playground "Live" link** — opens a sales page, not the notebooks the card describes.
  - *Severity:* medium. *Suggested fix:* link to the notebooks, or drop the link and keep GitHub.
- **Five `target="_blank"` links without `rel="noopener"`** — the TapiaTax, UserAuthGuard and Bessemer company names and both Education Playground links, left alone because wording edits next to them are pending. Current browsers imply `noopener`.
  - *Severity:* low. *Suggested fix:* add the attribute once those edits land.

## Build / runtime concerns

- **Contact form relies on `mailto:`** — the text now stays and can be copied, but nothing is sent from the page itself.
  - *Severity:* low. *Suggested fix:* send through a form service.
- **`CLAUDE.md` describes a removed metrics pipeline** — `metrics.js`, `metrics.json`, `scripts/build-metrics.ts` and `xp-window.js` no longer exist.
  - *Severity:* low. *Suggested fix:* prune those sections.

## Content gaps the reconciliation pass did NOT add (consider whether to add)

- **Dean's List & Honors at NJIT** — LinkedIn says "Dean's List and Honors". The main site does not currently surface education at all (it's only inside the Word resume modal). Optional: add an Education section.
  - *Severity:* low. *Suggested fix:* add a short education stripe.
- **Strive Digital Fitness** — listed on LinkedIn but not on resume. Per task spec, treated as low-priority. Currently *not* on the site, which is consistent with resume-as-source-of-truth.
  - *Severity:* none. *Suggested fix:* leave off unless wanted.

## Easter-egg copy (cosmetic, not factual)

- **`js/main.js` role-rotation array** — aspirational descriptors, not factual claims. Left unchanged.
  - *Severity:* none. *Suggested fix:* none.
