# Follow-ups (Deferred — non-content issues observed during the reconciliation pass)

Initial entries dated 2026-04-28; dead-code cleanup completed in a follow-on pass.
The three "Dead code from ..." sections that lived here previously have all been resolved
and removed from this file. Items below are still open.

Resolved 2026-12-29 and removed: missing `og:image` tags, `requestIdleCallback` fallback,
Three.js under reduced motion, background cost per frame, small accent text in the light theme,
resume typing time, terminal project listing, stocksandoptions.org repo link
(the `Stimulator` spelling is the real repo name), light-theme headings and focus rings, keyboard use of
the resume window, the "coming soon" downloads (removed until files exist), render-blocking fonts.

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

- **`og-image.png` is a plain gradient** — the image tags now point to it (1200×630), but it has no name or text, so shared links show an empty picture.
  - *Severity:* medium. *Suggested fix:* a designed card with the name on it, then change `twitter:card` from `summary` to `summary_large_image` and update the two alt texts.

## URL / link integrity

- **RIFE Gameplay Interpolation URL** — content reconciliation pass changed this from `Video-Frame-Interpolation` to `rife-gameplay-interpolation` (the resume URL). Not verified yet; if only the old repo exists publicly, the link will 404.
  - *Severity:* high if 404. *Suggested fix:* verify which repo exists; if both, ensure the resume's repo is the canonical one.
- **Education Playground "Live" link** — opens a sales page, not the notebooks the card describes.
  - *Severity:* medium. *Suggested fix:* link to the notebooks, or drop the link and keep GitHub.
- **Five `target="_blank"` links without `rel="noopener"`** — the TapiaTax, UserAuthGuard and Bessemer company names and both Education Playground links, left alone because wording edits next to them are pending. Current browsers imply `noopener`.
  - *Severity:* low. *Suggested fix:* add the attribute once those edits land.

## Build / runtime concerns

- **Contact form relies on `mailto:`** — the text now stays and can be copied, but nothing is sent from the page itself.
  - *Severity:* low. *Suggested fix:* send through a form service.
- **`CLAUDE.md` describes a removed metrics pipeline** — `metrics.js`, `metrics.json`, `scripts/build-metrics.ts` and `xp-window.js` no longer exist.
  - *Severity:* low. *Suggested fix:* prune those sections.
- **Three.js is a third of the page** — about 133 KB of the roughly 390 KB, plus parsing, to draw dots and lines. It never holds up the page, but phones pay for it too.
  - *Severity:* low. *Suggested fix:* draw them with a small WebGL script of our own.
- **Minimize and Maximize in the resume window** — do nothing.
  - *Severity:* low. *Suggested fix:* let Minimize close the window and Maximize fill the screen.

## Content gaps the reconciliation pass did NOT add (consider whether to add)

- **Dean's List & Honors at NJIT** — LinkedIn says "Dean's List and Honors". The main site does not currently surface education at all (it's only inside the Word resume modal). Optional: add an Education section.
  - *Severity:* low. *Suggested fix:* add a short education stripe.
- **Strive Digital Fitness** — listed on LinkedIn but not on resume. Per task spec, treated as low-priority. Currently *not* on the site, which is consistent with resume-as-source-of-truth.
  - *Severity:* none. *Suggested fix:* leave off unless wanted.

## Easter-egg copy (cosmetic, not factual)

- **`js/main.js` role-rotation array** — aspirational descriptors, not factual claims. Left unchanged.
  - *Severity:* none. *Suggested fix:* none.
