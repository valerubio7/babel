# Library forms: delete in Edit, author suggestions, less scroll, floating Add book

Four requests from one user message about the book detail and the add/edit forms. Each task ships as its own PR to `main`, like the recent library work.

## Specs

- **S1 — Delete only in Edit.** "y la opcion de delete book debe estar solo dentro de Edit". The "Delete book" action leaves the book detail view and appears only inside the edit view.
- **S2 — Author suggestions.** "al poner los autores si ya existe o el nombre es similar deberia sugerirtelo". While typing an author (add and edit forms), the user's existing authors that match or are similar to the text are suggested, and picking one fills the field with the existing name.
- **S3 — Less scroll in forms.** "trata de reducir el scroll en los formularios, es incomodo". The add and edit forms need less scrolling at common desktop sizes.
- **S4 — Floating Add book.** "el agregar libro tambien me gustaria q fuese flotante". Opening "Add book" from the library shows the form in a floating window over the library, like the book detail. (The earlier added clause "the full page `/library/new` keeps working on direct load" was not requested; superseded by S6.)
- **S5 — Book flies to the detail.** "m gusta la opcion 1 de animacion" — option 1 of `design/detail-motion/` (`01-flight.html`, "Book flies"): opening a book from the grid, the clicked 3D book turns face-front while it travels and scales from its grid slot to the cover position in the detail window, with the scrim and window appearing around it; closing reverses it (the cover flies back into its slot and turns back to the 3D pose). Reduced motion: no movement.
- **S6 — No full pages.** "muy mal, se supone q habiamos eliminado las paginas completas". There are no full pages for a book or for Add book: a direct load, refresh or new tab of `/library/<id>` (including `?edit=1` and `?delete=1`) or `/library/new` shows the library with the floating window open over it, exactly like a client navigation; closing leaves the library at `/library`.

## Tasks

- [x] T1 — S1 — delete only inside Edit — worker — commit: a59b38a
- [x] T2 — S4 — floating Add book window — worker — commit: 07ffc6a
- [x] T3 — S3 — compact add/edit form layout — worker — commit: d275017
- [x] T4 — S2 — author suggestions in add/edit — worker — commit: e8632df
- [x] T6 — S6 — no full pages: direct loads open the window over the library — worker — commit: e072484
- [x] T5 — S5 — book flies to the detail window — worker — commit: fcb18a6

## Log

- **L1** (user, original request, verbatim): "y la opcion de delete book debe estar solo dentro de Edit\n\nal poner los autores si ya existe o el nombre es similar deberia sugerirtelo \n\ntrata de reducir el scroll en los formularios, es incomodo\n\nel agregar libro tambien me gustaria q fuese flotante"
- **L2** (order): T1 → T2 → T3 → T4 run one at a time; they share BookEditForm/AddBookForm, so they are not independent writers.
- **L3** (design): `design/detail-motion/` (git-excluded, embeds real covers) with `01-flight.html` "Book flies", `02-exit.html` "Closing animation", `03-stagger.html` "Staggered content".
- **L4** (user, verbatim): "m gusta la opcion 1 de animacion" → S5/T5; `01-flight.html` chosen, 02 and 03 are alternatives. Order now T2 → T5 → T3 → T4 (T5 and T2 both touch the floating window).
- **L5** (T1 evidence): PR #12, commit a59b38a; full suite 267 pass.
- **L6** (T2 evidence): commit 07ffc6a; full suite 268 pass; window behavior checked only through the RSC payload (no browser).
- **L7** (T5 evidence): commit fcb18a6; FLIP flyer + WAAPI (no View Transitions: closing unmounts the window); full suite 270 pass; headless Chromium on the production build checked open/close/Esc/back/scrim/close-during-open/reduced motion. Safari/Firefox untested.
- **L8** (T3 evidence): commit d275017; overflow before→after at 1440×900: add window 20→0, edit window 138→0, pages 54–171→0; at 1366×768: add window 152→0, edit window 270→55, pages 186–303→93–122; full suite 270 pass.
- **L9** (T4 evidence): commit e8632df; suggestAuthors (accent/case folding, any word, prefix/contains, typo distance 1 for 4+ letters and 2 from 8, exact name → none, max 5) with 7 RED→GREEN tests; owner-scoped listAuthorNames; full suite 278 pass; combobox checked in headless Chromium incl. keyboard pick. Feature complete.
- **L10** (user, verbatim): "muy mal, se supone q habiamos eliminado las paginas completas". No earlier record of removing them (book-detail L8 kept the full page on direct load); the S4 clause keeping `/library/new` as a full page was added by the parent without a request. → S6/T6.
- **L11** (T6 evidence): commit e072484 (404 authored lines, one slice past ~400: kept whole since the layout move and the page removal are one rule). Library rendered once in library/layout.tsx (Next keeps the previous page hidden; a library per page duplicated ids). Full suite 278 pass; independent verify (Risk item 2) PASS on all 5 items; native review approved (review-10525628a02ec615) with advisory R3-001: no browser test for the direct-load close path (isLibraryEntry / push fallback).
