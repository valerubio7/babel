# Babel design system

Source of truth for tokens: `src/app/globals.css` (Tailwind v4 `@theme`). Brand direction: "Ex libris" (`design/brand/01-ex-libris.html`; the other directions in `design/brand/` are alternatives). Logo components: `src/components/brand/` (`Seal.tsx`, `Wordmark.tsx`, `Lockup.tsx`); favicon: `src/app/icon.svg` (+ `src/app/favicon.ico`). Library component rules come from `design/library/07-gallery-reading.html` (grid and captions) and `design/library/08-dark-panel.html` (shell, sidebar), restyled by section 5 of the Ex libris artboard. Babel is dark-only since S11 (`design/library/08-dark-panel.html` is the palette reference): the token names are kept, so `paper` is the page background and `ink` is the text color, and there is no light theme or toggle (`color-scheme: dark` on `body`).

## Colors

| Token | Value | Usage | Source |
| --- | --- | --- | --- |
| `--color-paper` | `#1b1714` | Page background (dark); text on accent fills is `on-accent`, not paper. Also the text on `ink` fills (active chip) | `src/app/globals.css` |
| `--color-surface` | `#26211c` | Plate: search field, fields and cards (artboard "Plate"), one step lighter than the page | `src/app/globals.css` |
| `--color-band` | `#2e2823` | Sidebar nav hover and pressed items, segmented status/format tracks, cover placeholder (a lighter tint of the page; `muted` on it is 5.5:1) | `src/app/globals.css` |
| `--color-ink` | `#f3eee2` | Text (light on dark), headings, active chip fill, ghost-button border, the logo on the page | `src/app/globals.css` |
| `--color-ink-hover` | `#d9d1c1` | Hover for `ink` fills (no screen uses an `ink` button now) | `src/app/globals.css` |
| `--color-muted` | `#a69e91` | Secondary text, placeholders, labels, inactive chips, field borders (artboard "Pencil") | `src/app/globals.css` |
| `--color-line` | `#3a332d` | Dividers, ornament rules, Digital tag outline (artboard "Fold"; decorative, never text; 1.4:1 on paper by design) | `src/app/globals.css` |
| `--color-accent` | `#7b1e2d` | Oxblood, fills only: primary button, sign-in plate, the logo diamond on a light ground. Never text, focus rings or borders on the dark page (use `accent-on-ink`) | `src/app/globals.css` |
| `--color-accent-hover` | `#93283a` | Primary button hover (lighter than `accent`, since darker would sink into the page) | `src/app/globals.css` |
| `--color-on-accent` | `#fbf8f1` | Text on `accent` (9.6:1) | `src/app/globals.css` |
| `--color-accent-on-ink` | `#d89aa4` | The accent for text, focus rings, borders, the alert bar and link/ghost hovers on the dark page; the logo diamond and hexagon (7.7:1 on paper, 6.9:1 on `surface`) | `src/app/globals.css` |
| `--color-page-edge` | `#cdc4b0` | Page block of the 3D library cover: paper lines (light stripe) | `src/app/globals.css` |
| `--color-page-edge-shade` | `#a39a86` | Page block of the 3D library cover: paper lines (shaded stripe) | `src/app/globals.css` |
| `--color-success` | `#8fb89a` | Moss, lightened for the dark page: status "finished" / "saved" when a screen needs a color (8.1:1 on paper, 7.2:1 on `surface`) | `src/app/globals.css` |

Contrast (WCAG): ink on paper 15.4:1 (AAA); `muted` on paper 6.7:1, on `surface` 6.0:1, on `band` 5.5:1; `accent-on-ink` on paper 7.7:1, on `surface` 6.9:1; `on-accent` on `accent` 9.6:1 and on `accent-hover` 7.6:1; `success` on paper 8.1:1, on `surface` 7.2:1. Accent split: oxblood `accent` only fills (the on-accent text on it passes), everything the user must read or see as a line on the dark page (text, focus ring, borders, alert bar) uses `accent-on-ink`, because oxblood on paper is only 1.8:1. Focus: `:focus-visible` is a 2px solid `--color-accent-on-ink` outline, 3px offset (1px on chips, 8px on cards). Errors use `ink` plus an `accent-on-ink` bar and an icon, never color alone. Cover colors are per-book data, not tokens.

## Typography

| Token | Value | Usage | Source |
| --- | --- | --- | --- |
| `--font-serif` | `"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif` | Everything: headings (weight 500), body, captions, cover titles, the search field text | `src/app/globals.css` |
| `--font-sans` | `system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", sans-serif` | Small uppercase labels, buttons, chips, meta and caption lines, counts | `src/app/globals.css` |

System stacks only; no web fonts. The `body` is serif at `--text-body`; `h1`–`h3` are weight 500.

| Token | Value | Usage | Source |
| --- | --- | --- | --- |
| `--text-title` | `56px` | Page title h1 (line-height 1.04, tracking -0.015em) | `src/app/globals.css` |
| `--text-title-sm` | `34px` | Page title at ≤760px (line-height 1.12) | `src/app/globals.css` |
| `--text-section` | `28px` | Section titles h2 (line-height 1.1, tracking -0.01em) | `src/app/globals.css` |
| `--text-section-sm` | `24px` | Section title at ≤760px | `src/app/globals.css` |
| `--text-empty` | `22px` | Empty-state message (line-height 1.3) | `src/app/globals.css` |
| `--text-hero` | `20px` | Drop zone message, book detail authors and fact values | `src/app/globals.css` |
| `--text-caption-title` | `17px` | Grid caption title (line-height 1.25) | `src/app/globals.css` |
| `--text-body` | `17px` | Body text, serif (line-height 1.55) | `src/app/globals.css` |
| `--text-meta` | `14px` | Buttons, chips, band author, section subtitle, toolbar meta (sans) | `src/app/globals.css` |
| `--text-caption` | `13px` | Grid caption author (sans) | `src/app/globals.css` |
| `--text-label` | `12px` | Group labels (sans, 600, uppercase, tracking .16em), chip counts, band format line | `src/app/globals.css` |
| `--text-tag` | `11px` | Digital tag (line-height 1, tracking .04em) | `src/app/globals.css` |

Numbers in counts use `font-variant-numeric: tabular-nums`. The former `--text-wordmark` token is gone: the wordmark is the logo, not text.

## Spacing

| Token | Value | Usage | Source |
| --- | --- | --- | --- |
| `--spacing-s1` | `4px` | Segmented track padding, chip gap | `src/app/globals.css` |
| `--spacing-s2` | `8px` | Icon-to-label gap, small gaps | `src/app/globals.css` |
| `--spacing-s3` | `12px` | Search vertical padding, caption top padding, toolbar gaps | `src/app/globals.css` |
| `--spacing-s4` | `16px` | Chip horizontal padding | `src/app/globals.css` |
| `--spacing-s5` | `24px` | Header vertical padding, button/search horizontal padding, title margin | `src/app/globals.css` |
| `--spacing-s6` | `32px` | Header gap, band horizontal padding, toolbar column gap | `src/app/globals.css` |
| `--spacing-s7` | `48px` | Main top padding, band item gap, toolbar bottom margin | `src/app/globals.css` |
| `--spacing-s8` | `64px` | Page horizontal padding, band bottom margin, empty-state padding | `src/app/globals.css` |

## Radius

| Token | Value | Usage | Source |
| --- | --- | --- | --- |
| `--radius-pill` | `999px` | Segmented track, chips, Digital tag | `src/app/globals.css` |
| `--radius-control` | `2px` | Buttons, search field and form fields: nearly square, like a printed label | `src/app/globals.css` |
| `--radius-band` | `2px` | Add-book card, book window, detail plates | `src/app/globals.css` |
| `--radius-cover` | `2px 3px 3px 2px` | Book cover (spine side slightly tighter) | `src/app/globals.css` |

## Shadows

| Token | Value | Usage | Source |
| --- | --- | --- | --- |
| `--shadow-cover-edge` | `inset 0 0 0 1px rgba(255, 255, 255, 0.06)` | Resting cover edge | `src/app/globals.css` |
| `--shadow-cover-hover` | `inset 0 0 0 1px rgba(255, 255, 255, 0.06), 0 14px 24px -14px rgba(0, 0, 0, 0.8)` | Cover plate in the book detail (the library card no longer uses it) | `src/app/globals.css` |

## Motion

| Token | Value | Usage | Source |
| --- | --- | --- | --- |
| `--duration-hover` | `0.25s` | Cover turn and lift (transform), floor shadow (opacity) | `src/app/globals.css` |
| `--duration-layout` | `0.5s` | Grid card repositioning (transform) after the first render | `src/app/globals.css` |
| `--duration-fast` | `0.15s` | Color feedback (color, background-color, border-color, opacity) on hover, press and focus; the `color-fade` utility, buttons, links, pills, chips, nav entries | `src/app/globals.css` |
| `--duration-enter` | `0.28s` | Things appearing (`animate-fade-in`, `animate-rise-in`) and the sidebar fold | `src/app/globals.css` |
| `--ease-hover` | `ease` | Cover lift and color feedback | `src/app/globals.css` |
| `--ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | Enter animations and the sidebar fold | `src/app/globals.css` |
| `--ease-layout` | `cubic-bezier(0.2, 0.75, 0.2, 1)` | Grid repositioning | `src/app/globals.css` |

- Cover hover and keyboard focus (library card): the 3D book turns from `rotateX(-6deg) rotateY(18deg)` to face front and lifts, `translateY(-4px) rotateX(0) rotateY(0)`, and the floor shadow fades from 1 to .55, all with `--duration-hover` / `--ease-hover`; under reduced motion the pose changes instantly.
- Grid cards animate `transform` with `--duration-layout` / `--ease-layout`, enabled only after first paint.
- Book flight (`design/detail-motion/01-flight.html`, `use-book-flight.ts`): opening a book from the grid, a clone of its 3D book (`.book-flyer`, fixed, z-70) flies from the slot to the cover in the window while it turns from the 3D pose to face front, `--duration-layout` / `--ease-layout` (transform only); the scrim fades in with `--duration-enter` / `--ease-out`, the window fades in (no rise) `0.1s` later, the cover appears when the book lands and the floor shadow fades out. Closing (Close, Esc, scrim, browser back) reverses it: the book flies back and turns to the card's pose, a stand-in scrim fades out (`--duration-enter`, `0.1s` delay) and the floor shadow returns. The card stays hidden while its book is away. Under reduced motion, with no source card, without a cover in the view (edit, direct load, Add book) or with the cover scrolled out of the window, nothing flies and the window keeps the enter animation below.
- Enter: `--animate-fade-in` (opacity 0→1) and `--animate-rise-in` (opacity 0→1, translateY(8px)→0, scale(.985)→1), `both` fill. Used by the book window (scrim fades, window rises), the delete confirmation (overlay fades, card rises), the phone nav when the folded sidebar opens (rises) and masonry cards that appear after a filter/search change (fade; never on first render, so content is visible without JS).
- Sidebar fold: the column transitions `grid-template-columns` with `--duration-enter` / `--ease-out`; in the rail the labels, counts, BABEL and group captions fade with opacity (they stay in the accessibility tree) and the aside's overflow clips them.
- Only transform, opacity, color properties and the sidebar fold's `grid-template-columns` animate.
- `prefers-reduced-motion: reduce`: one global rule turns every transition and animation off (`transition: none`, `animation: none`), so everything snaps to its end state.

## Component rules

Source: `design/brand/01-ex-libris.html` (sections 1, 3, 5) over `design/library/07-gallery-reading.html`; code in `src/app/globals.css` (`btn-primary`, `btn-ghost`), `src/components/brand/` and `src/features/books/components/`.

### Logo

- **Seal** (`Seal`): a bookplate seal on a 64×64 grid: a hexagonal gallery around an open book. Full seal (three rings, hexagon, book) from 40 px up; below 40 px the small variant (one heavy ring, a larger book, no hexagon) so it stays legible down to 16 px.
- **Wordmark** (`Wordmark`): spaced capitals B A B E L on a 252×72 grid, the A without a crossbar and with a diamond in its counter, closed by a colophon rule with a hexagon. The letters are SVG paths, not text, so it looks the same on every OS.
- **Lockup** (`Lockup`): seal + wordmark on a 336×72 grid. It is the logo of the app header and the public home. Accessible name "Babel": the SVG has `role="img"` and `aria-label="Babel"`, inner shapes are `aria-hidden`. When it links home, the link's name comes from that label.
- **Color**: all shapes are `currentColor`; the diamond and hexagon of the wordmark are the only accent (`tone="dark"` (default): `--color-accent-on-ink`; `tone="light"`: `--color-accent`; `tone="oxblood"`: `currentColor`, because accent on accent disappears).
- **On the page** (dark, the default): text color `--color-ink`, `tone="dark"` (the default of `Wordmark` and `Lockup`; rose diamond). **On a light ground** (not used by the app): text color dark, `tone="light"` (oxblood diamond). **On oxblood** (`--color-accent` panel): text color `--color-on-accent`, `tone="oxblood"`.
- **Clear space**: free space equal to the height of the B on every side of the wordmark and lockup (32/72 of its height); half of the seal's diameter around the seal alone.
- **Minimum size**: lockup and wordmark 160 px wide (the thin rule and diamond disappear below that); below 160 px use the seal alone. Seal alone at 16 px (favicon) and 32 px uses the small variant; at 64 px and up, the full seal.
- **Favicon**: `src/app/icon.svg` is the small seal in paper on an oxblood rounded square (legible on light and dark tabs); `src/app/favicon.ico` carries the same mark at 16, 32 and 48 px for browsers that do not read SVG icons.

### Buttons

- **Primary** (`btn-primary`): `accent` background, `on-accent` text, `radius-control`, min-height 44px, padding 0 `s5`, sans 600 14px uppercase with tracking .14em, no wrapping; hover `accent-hover`. Used for "Add book", "Create account", "Go to your library". At ≤760px the header "Add book" is a 44px square showing "+" (the label stays for screen readers).
- **Ghost** (`btn-ghost`): same type and size, transparent, 1px `ink` border; hover turns text and border `accent-on-ink`. Used for "Sign in" (home) and "Clear filters".

### Library

- **Library shell** (`/library`, `design/library/08-dark-panel.html`; code `Library.tsx`, `LibrarySidebar.tsx`): full page, two columns (260px sidebar | main), the main column scrolls with the page. Sidebar: `surface`, 1px `line` right border, sticky full height. Its top is the logo button (small Seal + "BABEL" serif 22px, tracking .32em): the only fold toggle (`aria-expanded`, `aria-controls="side-nav"`, title "Hide sidebar"/"Show sidebar"). Folded on desktop = 72px icon rail (labels, counts and BABEL fade out and stay in the accessibility tree; group captions become rules); on ≤760px the sidebar stacks above the content and folded shows only the logo row. Default (no click yet) comes from CSS: open on desktop, folded on phones. The grid-columns transition is off under reduced motion. The other app screens keep the `AppHeader` (lockup linking to `/library`, Sign out).
- **Search field**: in the library top bar (with `btn-primary` "Add book" and the quiet Sign out), 1px `bottom` `line` rule under the bar; max width 420px, magnifier icon at the left, sans 14px text, `band` at 60% background, 1px `line` border, rounded 8px, min-height 44px, visually hidden label "Search titles and authors".
- **Sidebar nav** (`FilterGroup.tsx`: `NavButton`, `FilterGroup`): "All books" (pressed when no status or format filter; resets both), then the sans `label` captions "Status" (Reading, Pending, Finished with status icons) and "Format" (Physical, Digital), each caption over a 1px `line` rule. Each item is a button with `aria-pressed`: min-height 44px, `radius-control`, sans 14px `muted`, icon 15px, count right-aligned (12px, tabular, 80% opacity); hover and pressed are `band` background with `ink` text. Clicking a pressed status or format returns that filter to all; `?status=` and `?format=` stay independent. On phones the items are pills in a horizontal scroll row. The main head is the view title (h1 serif 34px: "All books", the label, or "Reading · Digital"), the count (`summary()`) and "Sorted by date added".
- **Status icons**: 16×16 viewBox, `currentColor`, shown at 14px in chips and 12px in captions. Pending: empty circle (`cx 8 cy 8 r 6.25`, stroke 1.5, no fill). Reading: same circle plus a filled right half `M8 1.75a6.25 6.25 0 0 1 0 12.5z`. Finished: circle filled with `currentColor`.
- **Cover card + caption**: justified rows in date order (left to right, top to bottom), gap 34px (17px under 600px wide); a row aims for a 450px cover height (230px under 600px): it takes or leaves the card that would overflow, whichever lands its height closer to the target, then fills the width exactly; the "Cover size" − / + buttons (44px, `muted`, `line` border, after "Sorted by date added") scale that target by 0.6–1.3 (default 1), remembered per browser; the last row stays at the target height, left-aligned; each cover keeps its real aspect ratio. Cover: a 3D book under `perspective` 530cqw (800px at the 151px artboard width) with origin 50% -25%, turned `rotateX(-6deg) rotateY(18deg)`; depth is 16cqw of the card width (24px at the artboard width), so it follows the zoom. Faces: front (cover image, `0 3px 3px 0` radius, hinge groove at 5%, `shadow-cover-edge`), spine (the cover's own left edge as background, `auto 100%` left, under a cylindrical darkening gradient; no per-book color is stored), page block top (`page-edge` / `page-edge-shade` 1px lines between 2px `band` boards) and a blurred floor shadow. The turn leans a book left by about 5% of its width, inside the 17px gap at the smallest cover size; the lower left corner dips about 5% of the card width below the slot, so the caption padding grows with it. Hover and keyboard focus turn it to face front and lift it 4px. Caption (padding-top `max(s3, 5.5cqw + 6px)`, the card link is the size container): title serif 17px, clamped to 2 lines; below it a row with status icon (12px), author (sans 13px `muted`, ellipsis) and, only when digital, the Digital tag. The grid lists every shown book, reading ones included.
- **Digital tag**: pill, 1px `line` border, sans 11px `muted`, padding 3px 6px, text "Digital". Shown only for digital books.
- **Empty state**: centered, padding `s8` vertical, serif 22px message ("Your library is empty" with a primary "Add book", or "No books match these filters." with a ghost "Clear filters").
- **Public home**: the lockup (380px wide, inside the `h1`), the tagline in `muted`, then "Sign in" (ghost) and "Create account" (primary), or "Go to your library" when signed in.
- **Sign-in** (Ex libris plate): two columns from 1024px (5fr plate | 6fr form). The plate is an `accent` panel with a 1px inset `on-accent` frame (`s4` in, 50% opacity), the 132px Seal (`on-accent` text on the oxblood plate) and the Borges quote (serif 28px italic, `figure`/`blockquote lang="es"`, sans caption in uppercase) and a sans tag at the bottom. The form side is `paper`, max width 420px, centered: `auth-kicker` "Ex libris", serif title 56px, `muted` lead, fields, full-width `btn-primary` (min-height 52px), then a ◆ ornament between two `muted` rules and the quiet `auth-link` to sign-up. Below 1024px the plate is a 220px header band with a 72px Seal and the oxblood wordmark; the title is 34px and the kicker is hidden.
- **Sign-up** (bookplate): on `paper` with a decorative `line` honeycomb of hexagons, a centered card (max width 560px, `surface`, 1px `ink` border plus an inset 1px `ink` frame 8px in) holding the 64px `accent-on-ink` Seal, the `auth-kicker` "Ex libris" centered, the serif title (44px; 34px on mobile), an italic `muted` line, and the same fields (name, email, password with "At least 8 characters."), `btn-primary` and `auth-link` to sign-in as the sign-in screen.
- **Auth fields and alert**: label sans 12px 600 uppercase tracking .16em `muted`; field min-height 52px, `radius-control`, 1px `muted` border, `surface` background, serif 17px, `aria-invalid` turns the border `ink`. The form error is the alert: `role="alert"`, `radius-control`, 1px `ink` border with a 4px `accent-on-ink` left bar, `accent-on-ink` at 10% background (oxblood at 8% is invisible on the dark page), warning icon, sans 15px 600 `ink` (`alert` utility in `globals.css`).
- **Add a book** (`/library/new`, "Focused card"): one `surface` card, max width 880px, centered under the app header, 1px `line` border, `radius-band`, padding `s6`; above it the back link "← Your library" (sans 14px `muted`, 44px target). Under 760px the card has no border, background or padding (the page keeps `s5` of side padding). Fields use the shared `field-label` / `field-input` utilities of `globals.css` (as in the auth fields, but `paper` background inside the card and `surface` on mobile, and at the 44px minimum height, `INPUT` in `AddBookForm.tsx`, instead of the auth fields' 52px). Both forms are compact so they fit the 1040px window without scrolling at 1440×900 (vertical gaps `s3`–`s5`, no section taller than it needs), the `btn-primary` Search / Save book and `btn-ghost` secondary buttons. From the library it opens as the same floating window as the book detail (`BookModal`, top bar "Add book", named by the card title; the card has no border or background there, the window is the frame); a direct load or reload of `/library/new` renders the page described here. One URL, four card states, all plain links and GET/POST forms, so they work without JavaScript:
  - **Search** (no query): serif title "Add a book" (56px; 34px on mobile), a short `muted` hint, the search field with the oxblood Search button (label "Search by title or ISBN"; stacks under 480px), then a 1px `line` rule and the quiet `auth-link` "Can't find it? Add it manually" (`?manual=1`, keeping `q`).
  - **Results**: same card; title 34px, the search stays on top. "N editions for “q”" (serif 28px) and the sans `muted` line "Choose the one that matches your copy.", then a list of rows between 1px `line` rules: 72px cover (56px under 480px), serif 17px title, sans 13px `muted` authors, and a ghost "Choose" tag (hidden under 480px). Each row is a link to `?q&pick`. The "Can't find it? Add it manually" link closes the card. No results and "Search is unavailable right now. Try again in a moment." appear inside the card below the field, with the same manual link.
  - **Picked**: two columns (180px | 1fr, one column ≤760px, gap `s6`). Left: the 180px cover (96px on mobile), the ghost "Use my own image instead" (wraps to two lines; the file input `cover` inside its label; the cover switches to the chosen image) and the hint or chosen file name. Right: the `auth-kicker` "Your edition", the title (serif 34px; 24px on mobile), authors (sans 14px `muted`), the `auth-link` "← Change edition" (to `?q=`), then the form in a two-column grid, gap `s4` × `s6` (title | authors; status | format; one column on mobile): the segmented controls use `band` track, `radius-control` chips, `ink` active chip; the footer is a `line`-ruled row with the primary "Save book" on the right (mobile: full width). There is no "Other editions" list.
  - **Manual** (`?manual=1`): header "← Back to search" (to `?q=`), title "Add it manually" (34px) and a `muted` line, then the drop zone and the same form grid and footer (Save book only), all in one column of the window. Drop zone: 1px dashed `muted` border (solid `accent-on-ink` on `band` while dragging over it, `ink` on error), `surface` background, `radius-control`, padding `s5` × `s6`; a 32px upload icon (a 72px cover preview once a file is chosen), serif 20px "Drop your cover image here" (the file name once chosen), sans 14px `muted` hint "JPEG, PNG, WebP, AVIF or GIF, up to 5 MB.", and a ghost "Choose image" (visual only). The real `<input type=file name=cover required>` covers the whole zone with opacity 0, so click, keyboard (visible `accent-on-ink` focus ring on the zone) and drop work natively; JavaScript only adds the drag highlight. Under 760px the zone stacks and centers.
  - **Errors**: field errors sit under their field (sans 14px 600 `ink`; the format track gets a 1px `ink` outline); the form error is the alert above the grid; after an upload error the note "Choose the image file again: your browser can't keep it after an error." appears under the cover control; submitted values are kept. Authors: one input per row with a quiet underlined "Remove" (JS) and a ghost "Add author". Each author input is a combobox (`AuthorInput`, WAI-ARIA combobox + listbox: `role="combobox"`, `aria-expanded`, `aria-controls`, `aria-autocomplete="list"`, `aria-activedescendant`) that suggests up to 5 of the user's own existing authors: a `surface` plate with a 1px `line` border, `radius-control`, a soft shadow, opening right under the input over the next fields (absolute, not pushing the layout, so the form does not grow or scroll); options are 44px tall, sans 16px `muted`, and the active one is `accent-on-ink`, semibold and underlined. ArrowUp/Down move, Enter picks the active option without submitting, Escape closes only the list, a click picks, blur closes; picking writes the existing name exactly.

### Book detail

Source: `design/book-detail/04-bookplate-floating.html` (window) and `01-bookplate-page.html` (page); code in `src/app/(app)/library/` (`[bookId]`, `@modal`) and `src/features/books/components/` (`BookDetail`, `BookEditForm`, `StatusForm`, `DeleteConfirm`, `BookModal`, `detail-classes.ts`).

- **Two shells, one `BookDetail`**: from a library card the same URL opens as a floating window over the still-mounted library; a direct load, reload or shared link renders the full page (app header, "← Your library" back link, no dialog). Heading is `h2` in the window, `h1` on the page.
- **Window** (`role="dialog"`, `aria-modal="true"`, named by the title): black at 60% scrim (`bg-black/60`; `ink` would turn light), window 1040px wide (at most the viewport height minus `s6`, scrolling inside), `paper`, 1px `ink` border, `radius-band`, with a top bar (sans `label` "Book detail", 44px square Close with a 1px `ink` border). Opened from a library card, the card's book flies into the cover plate (see Motion "Book flight"). Focus starts on Close; Esc, Close and a click on the scrim leave (back in history); the library behind is `inert` and focus returns to the card. At ≤760px it is a full-height sheet: no radius, border or scrim.
- **Two columns** (5fr | 7fr, one column ≤760px): the cover plate (`band`, 1px `line`, inner hairline frame `s3` in, cover with the library's spine gradient and `shadow-cover-hover`, 300px max in the window, 400px on the page, 220px on mobile, the 48px Seal with the "Ex libris" label) and the bookplate (`surface`, 1px `ink` border plus an inset 1px `ink` frame 8px in, `auth-kicker` "Ex libris", serif title 56px, 34px on mobile, italic serif `muted` authors, a ◆ ornament between two `muted` rules).
- **Facts**: `dl` rows of a 110px sans `label` (600, uppercase, tracking .16em, `muted`) and a serif 22px value, separated by 1px `line` rules: Status (the pills), Format, "Registered" with a UTC date (`Dec 9, 2026`).
- **Status pills**: the filter's segmented track (`rounded-pill`, `band`), each pill a submit button of one form; `aria-pressed="true"` is `ink` with `paper` text. With JS the pill moves at once and "Saved: Finished" shows next to it (`role="status"`, `success`, with a check); an error shows below. Without JS it is a plain post that re-renders with the same message.
- **Actions row** (top rule `muted`): ghost "Edit" with a pencil icon only; the detail offers no Delete.
- **Edit** (`?edit=1`, in place with JS, server-rendered without): the plate gets a dashed `muted` border on `surface` and the controls "Upload another image" (file input `cover`, 5 MB client check) and "Choose another edition"; in the window the two columns are 320px (cover plate, cover 220px max, buttons at `s4` padding) | 1fr, on the page 5fr | 7fr (cover 260px max), one column ≤760px, with `s4` padding and `s3` gaps; the bookplate (`s5` padding) becomes a form: title, one input per author row (+ "Add author" and "Remove" with JS), status and format pills as radios side by side (they wrap when the width is short), "Cancel" (link back) and "Save changes", and below them, under its own 1px `line` rule so it is not hit by accident, the quiet "Delete book" (`btn-quiet`: sans 600 `muted` underlined, trash icon, `accent-on-ink` on hover; the only place Delete lives). "Choose another edition" (`?edit=1&q=`) swaps the card for "← Back to editing", the search field and the same `EditionCard` rows, each linking to `?edit=1&coverId=`; the plate then previews that edition. Field errors sit under their field, the form error is the alert, values are kept.
- **Delete** (`?delete=1`, reached from "Delete book" in the edit view): a confirmation layered inside the window or page (`surface` at 85% over the detail, which is `inert`; no second scrim): 560px `surface` card, 1px `ink` border with a 4px `accent-on-ink` left bar (`role="alertdialog"`), 88px cover, serif "Delete <title>?", "This removes the book and its cover. This can't be undone.", ghost "Cancel" and primary "Delete". Esc or Cancel dismisses it; Delete returns to `/library`.
