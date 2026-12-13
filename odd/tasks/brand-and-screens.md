# Babel — brand and screen redesign

Explore brand directions (logo + visual system) and redesign the sign-in, sign-up and add-book screens; then sync the chosen direction into the design system and implement it.
Branch: `feat/brand` (stacked on `feat/upload-cover`; the design artifacts were committed on `feat/upload-cover` in `aaab7df`). Chosen: brand `design/brand/01-ex-libris.html`, add-book `design/add-book/03-single-card.html`.

## Specs

- **S1 — Request.** User: "quiero mejorar la ui de las pantallas de sign in y sign up y new book" / "ademas quiero mejorar el sistema visual, quiero un logo y opciones de mejora de marca".
- **S2 — Problems to solve.** User answers: "Se ven genéricas / sin personalidad", "Add a book es confusa o larga", "Falta jerarquía y aire".
- **S3 — Brand.** User: "proba varias direccione" — several brand directions to choose from.
- **S4 — Logo.** User: "Mostrame ambas" — both a typographic wordmark and a symbol + wordmark.

## Tasks

- [x] T1 — S1, S3, S4 — brand directions in `design/brand/` (logo wordmark + symbol, palette, type, sign-in and sign-up applied) — worker — commit: see L5
- [x] T2 — S1, S2 — add-book flow directions in `design/add-book/` with the current system — worker — commit: see L5
- [x] T3 — superseded by T4–T6 (user picked directions).
- [x] T4 — S1, S3, S4 — brand foundation from `brand/01-ex-libris.html`: Ex libris tokens in `src/app/globals.css`, seal + wordmark components, favicon, app header, library restyle, `design/system.md` + `system.html` sync — worker — commit: see L7
- [x] T5 — S1, S2 — sign-in and sign-up per `brand/01-ex-libris.html` section 4 — worker — commit: see L8
- [x] T6 — S1, S2 — `/library/new` as the Focused card of `add-book/03-single-card.html` in the Ex libris brand — worker — commit: see L10

## Log

- **L1** (user, verbatim): "quiero mejorar la ui de las pantallas de sign in y sign up y new book / ademas quiero mejorar el sistema visual, quiero un logo y opciones de mejora de marca"
- **L2** (user answers): problems = "Se ven genéricas / sin personalidad", "Add a book es confusa o larga", "Falta jerarquía y aire"; brand = "proba varias direccione"; logo = "Mostrame ambas".
- **L3** (T1, S1, S3, S4): design `design/brand/` with 3 brand-direction artboards, each with wordmark + symbol/lockup logos, palette with contrast ratios, typography, sign in / sign up (desktop) and sign in (mobile), and a library sample: `01-ex-libris.html` (classic editorial, bookplate seal), `02-cuaderno.html` (reading diary, ruled notebook), `03-indice.html` (modern minimal, hexagon + one accent). Proposals that would replace `design/system.md` if chosen; add-book (S2) is not covered here (T2).
- **L4** (T2, worker): add-book directions in `design/add-book/` (01-stepper, 02-side-panel, 03-single-card) for S1, S2 — 3 structures (steps / results + panel / focused card), frames for empty, results, picked, error "Choose a format.", manual upload and mobile 390; design/system.md self-check passed; awaiting user pick.
- **L5** (parent): reviewed screenshots of both designs; committed `design/brand/` and `design/add-book/` together ("design: add brand directions and add-book flow directions"). Awaiting the user's pick of one brand direction and one add-book structure.
- **L6** (user picks, verbatim): brand "01 Ex libris"; add-book "03 Focused card". Chosen artboards: `brand/01-ex-libris.html` and `add-book/03-single-card.html`; the other artboards stay as alternatives. Implement handoffs requested from the canvas for both.
- **L7** (T4 evidence): Ex libris tokens in `src/app/globals.css` (names kept per role; new `--color-accent` #7b1e2d, `--color-accent-hover`, `--color-on-accent`, `--color-accent-on-ink`, `--color-success`, `--radius-control`; body serif, sans for labels/buttons/meta; title 56 px, body 17 px); `src/components/brand/{Seal,Wordmark,Lockup}.tsx` (all-path SVG, `role="img"` "Babel", small seal variant below 40 px); `src/app/icon.svg` + regenerated `favicon.ico` (Safari); header lockup and accent "Add book", home lockup, library restyle; `design/system.md`/`system.html` re-synced. RED 0/4 → GREEN 4/4 (`tests/brand.test.ts`). Parent reran: build 0, test 164/164, lint 0, tsc 0; reviewed library and favicon screenshots. Deviations: mobile header is two rows with a 44 px "+" button; Reading band keeps a tint; Save/Search stay ink until T6. Commit: `feat: apply the Ex libris brand foundation`.
- **L8** (T5 evidence): sign-in two columns (oxblood plate with Seal and the Borges quote as `figure`/`blockquote lang="es"`, quiet form side), sign-up bookplate card on a decorative honeycomb, mobile header band below 1024 px; presentation only (actions, field names, messages, redirects unchanged). RED 2 fail → GREEN 6/6 (`tests/brand.test.ts`). Parent reran: build 0, test 166/166, lint 0, tsc 0; reviewed sign-in error and sign-up screenshots. Remaining small deltas vs artboard: alert tint from `accent/8`, mobile title 34 px, a few px of rhythm. Commit: `feat: restyle sign-in and sign-up in the Ex libris brand`.
- **L9** (native review of `1d4d117`+`24da4ff`, base `58e35bb`, via a temporary worktree): assess said due (auth hot path); lenses risk, readability, reliability; approved, burned (`review-febcba0181e8b3a1`); 15 non-blocking advisories (R2-001..R2-011, R3-001..R3-004). Follow-ups planned: explicit form name for AuthForm (R2-003/R3-003), a lockup/seal test that can fail (R3-001), a favicon.ico test (R3-004), system.md auth rules (R2-001, done in T6), handoff state (R2-002).
- **L10** (T6 evidence): `/library/new` as the Focused card: one 880 px card; search, results as compact rows with "Choose", no-results/unavailable inside the card; picked edition as the card header ("YOUR EDITION", "← Change edition" to `?q=`) with the two-column form and "Use my own image instead"; manual state with `DropZone` (real `input type=file name=cover required` covering the zone; works without JS); "Other editions" removed; utilities `field-label`, `field-input`, `alert`; `design/system.md` auth and add-book rules updated. RED 3 fail → GREEN (35/35 in the page and upload tests). Parent reran: build 0, test 169/169, lint 0, tsc 0; reviewed results, picked and manual screenshots. Remaining deltas vs artboard: generic manual lead, extra empty author row, link instead of dashed teaser, title 56 px. Commit: `feat: rebuild add-book as a focused card`.
