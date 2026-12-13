# Babel — brand and screen redesign

Explore brand directions (logo + visual system) and redesign the sign-in, sign-up and add-book screens; then sync the chosen direction into the design system and implement it.
Branch: `feat/upload-cover` for design artifacts until a design branch is cut. Design-only until the user picks directions.

## Specs

- **S1 — Request.** User: "quiero mejorar la ui de las pantallas de sign in y sign up y new book" / "ademas quiero mejorar el sistema visual, quiero un logo y opciones de mejora de marca".
- **S2 — Problems to solve.** User answers: "Se ven genéricas / sin personalidad", "Add a book es confusa o larga", "Falta jerarquía y aire".
- **S3 — Brand.** User: "proba varias direccione" — several brand directions to choose from.
- **S4 — Logo.** User: "Mostrame ambas" — both a typographic wordmark and a symbol + wordmark.

## Tasks

- [x] T1 — S1, S3, S4 — brand directions in `design/brand/` (logo wordmark + symbol, palette, type, sign-in and sign-up applied) — worker — commit: see L5
- [x] T2 — S1, S2 — add-book flow directions in `design/add-book/` with the current system — worker — commit: see L5
- [ ] T3 — after the user picks — design system sync + implementation — commit: _pending_

## Log

- **L1** (user, verbatim): "quiero mejorar la ui de las pantallas de sign in y sign up y new book / ademas quiero mejorar el sistema visual, quiero un logo y opciones de mejora de marca"
- **L2** (user answers): problems = "Se ven genéricas / sin personalidad", "Add a book es confusa o larga", "Falta jerarquía y aire"; brand = "proba varias direccione"; logo = "Mostrame ambas".
- **L3** (T1, S1, S3, S4): design `design/brand/` with 3 brand-direction artboards, each with wordmark + symbol/lockup logos, palette with contrast ratios, typography, sign in / sign up (desktop) and sign in (mobile), and a library sample: `01-ex-libris.html` (classic editorial, bookplate seal), `02-cuaderno.html` (reading diary, ruled notebook), `03-indice.html` (modern minimal, hexagon + one accent). Proposals that would replace `design/system.md` if chosen; add-book (S2) is not covered here (T2).
- **L4** (T2, worker): add-book directions in `design/add-book/` (01-stepper, 02-side-panel, 03-single-card) for S1, S2 — 3 structures (steps / results + panel / focused card), frames for empty, results, picked, error "Choose a format.", manual upload and mobile 390; design/system.md self-check passed; awaiting user pick.
- **L5** (parent): reviewed screenshots of both designs; committed `design/brand/` and `design/add-book/` together ("design: add brand directions and add-book flow directions"). Awaiting the user's pick of one brand direction and one add-book structure.
