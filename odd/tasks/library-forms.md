# Library forms: delete in Edit, author suggestions, less scroll, floating Add book

Four requests from one user message about the book detail and the add/edit forms. Each task ships as its own PR to `main`, like the recent library work.

## Specs

- **S1 — Delete only in Edit.** "y la opcion de delete book debe estar solo dentro de Edit". The "Delete book" action leaves the book detail view and appears only inside the edit view.
- **S2 — Author suggestions.** "al poner los autores si ya existe o el nombre es similar deberia sugerirtelo". While typing an author (add and edit forms), the user's existing authors that match or are similar to the text are suggested, and picking one fills the field with the existing name.
- **S3 — Less scroll in forms.** "trata de reducir el scroll en los formularios, es incomodo". The add and edit forms need less scrolling at common desktop sizes.
- **S4 — Floating Add book.** "el agregar libro tambien me gustaria q fuese flotante". Opening "Add book" from the library shows the form in a floating window over the library, like the book detail; the full page `/library/new` keeps working on direct load.

## Tasks

- [x] T1 — S1 — delete only inside Edit — worker — commit: a59b38a
- [ ] T2 — S4 — floating Add book window — worker — commit: —
- [ ] T3 — S3 — compact add/edit form layout — worker — commit: —
- [ ] T4 — S2 — author suggestions in add/edit — worker — commit: —

## Log

- **L1** (user, original request, verbatim): "y la opcion de delete book debe estar solo dentro de Edit\n\nal poner los autores si ya existe o el nombre es similar deberia sugerirtelo \n\ntrata de reducir el scroll en los formularios, es incomodo\n\nel agregar libro tambien me gustaria q fuese flotante"
- **L2** (order): T1 → T2 → T3 → T4 run one at a time; they share BookEditForm/AddBookForm, so they are not independent writers.
