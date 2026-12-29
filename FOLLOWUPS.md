# Follow-ups (Deferred — non-content issues observed during the reconciliation pass)

Initial entries dated 2026-04-28; dead-code cleanup completed in a follow-on pass.
The three "Dead code from ..." sections that lived here previously have all been resolved
and removed from this file. Items below are still open.

Resolved 2026-12-29 and removed: missing `og:image` tags, `requestIdleCallback` fallback,
Three.js under reduced motion, terminal project listing, stocksandoptions.org repo link
(the `Stimulator` spelling is the real repo name).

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

- **Contact form relies on `mailto:`** — with no mail app set up, nothing opens, yet the form says it did and then clears the message.
  - *Severity:* medium. *Suggested fix:* keep the text and offer to copy it, or send through a form service.
- **Resume window types the whole document out** — over a minute and a half before the last line appears, and "Download PDF" only shows "coming soon".
  - *Severity:* medium. *Suggested fix:* finish instantly on click or key press, and add a real PDF.
- **`three-background.js` compares every particle pair each frame** — about 500,000 checks per frame, on phones too.
  - *Severity:* medium. *Suggested fix:* fewer particles and no connecting lines on small screens; stop the loop at zero opacity.
- **Accent color on light backgrounds** — `--primary-color` (#00d4ff) is used for small text in the light theme at under 2:1 contrast.
  - *Severity:* medium (a11y). *Suggested fix:* a separate, darker text accent for `[data-theme="light"]`.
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
