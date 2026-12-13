# Babel design system

Source of truth for tokens: `src/app/globals.css` (Tailwind v4 `@theme`). Brand direction: "Ex libris" (`design/brand/01-ex-libris.html`; the other directions in `design/brand/` are alternatives). Logo components: `src/components/brand/` (`Seal.tsx`, `Wordmark.tsx`, `Lockup.tsx`); favicon: `src/app/icon.svg` (+ `src/app/favicon.ico`). Library component rules come from `design/library/07-gallery-reading.html`, restyled by section 5 of the Ex libris artboard. No dark mode.

## Colors

| Token | Value | Usage | Source |
| --- | --- | --- | --- |
| `--color-paper` | `#f3eee2` | Page background; text on accent buttons is `on-accent`, not paper | `src/app/globals.css` |
| `--color-surface` | `#fbf8f1` | Plate: search field, fields and cards (artboard "Plate") | `src/app/globals.css` |
| `--color-band` | `#ebe3d0` | Reading band and segmented filter track (a tint of paper; `muted` on it is 6.0:1) | `src/app/globals.css` |
| `--color-ink` | `#1b1714` | Text, headings, active chip, ghost-button border, logo on paper | `src/app/globals.css` |
| `--color-ink-hover` | `#3a342d` | Hover for `ink` fills (buttons of the sign-in, sign-up and add-book screens, not yet restyled) | `src/app/globals.css` |
| `--color-muted` | `#5a5247` | Secondary text, placeholders, labels, inactive chips, field borders (artboard "Pencil") | `src/app/globals.css` |
| `--color-line` | `#d2c8b2` | Dividers, ornament rules, Digital tag outline (artboard "Fold"; decorative, never text) | `src/app/globals.css` |
| `--color-accent` | `#7b1e2d` | Oxblood: primary button, focus ring, link hover, seal panel, the logo diamond on paper | `src/app/globals.css` |
| `--color-accent-hover` | `#5c1421` | Primary button hover | `src/app/globals.css` |
| `--color-on-accent` | `#fbf8f1` | Text on `accent` (9.6:1) | `src/app/globals.css` |
| `--color-accent-on-ink` | `#d89aa4` | Accent where the background is ink: the logo diamond and hexagon on ink (7.7:1) | `src/app/globals.css` |
| `--color-success` | `#2f5f3f` | Moss: status "finished" / "saved" when a screen needs a color (6.4:1 on paper); not used by the library yet | `src/app/globals.css` |

Paper and ink are 15.4:1 (AAA); `muted` on paper is 6.6:1, on `surface` 7.2:1; `accent` on paper is 8.8:1. Focus: `:focus-visible` is a 2px solid `--color-accent` outline, 3px offset (1px on chips, 8px on cards). Errors use `ink` plus an `accent` bar and an icon, never color alone. Cover colors are per-book data, not tokens.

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
| `--text-hero` | `20px` | Reading band caption title | `src/app/globals.css` |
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
| `--radius-band` | `2px` | Reading band (0 at ≤760px) | `src/app/globals.css` |
| `--radius-cover` | `2px 3px 3px 2px` | Book cover (spine side slightly tighter) | `src/app/globals.css` |

## Shadows

| Token | Value | Usage | Source |
| --- | --- | --- | --- |
| `--shadow-cover-edge` | `inset 0 0 0 1px rgba(0, 0, 0, 0.08)` | Resting cover edge | `src/app/globals.css` |
| `--shadow-cover-hover` | `inset 0 0 0 1px rgba(0, 0, 0, 0.08), 0 14px 24px -14px rgba(40, 30, 10, 0.45)` | Cover on card hover/focus (with translateY(-4px)) | `src/app/globals.css` |

## Motion

| Token | Value | Usage | Source |
| --- | --- | --- | --- |
| `--duration-hover` | `0.25s` | Cover lift (transform, box-shadow) and primary button background | `src/app/globals.css` |
| `--duration-layout` | `0.5s` | Masonry card repositioning (transform) after the first render | `src/app/globals.css` |
| `--ease-hover` | `ease` | Cover lift and primary button | `src/app/globals.css` |
| `--ease-layout` | `cubic-bezier(0.2, 0.75, 0.2, 1)` | Masonry repositioning | `src/app/globals.css` |

- Cover hover: `translateY(-4px)` plus `--shadow-cover-hover`, using `--duration-hover` / `--ease-hover`.
- Masonry cards animate `transform` with `--duration-layout` / `--ease-layout`, enabled only after first paint.
- `prefers-reduced-motion: reduce`: all card, cover and button transitions are disabled (`transition: none`).

## Component rules

Source: `design/brand/01-ex-libris.html` (sections 1, 3, 5) over `design/library/07-gallery-reading.html`; code in `src/app/globals.css` (`btn-primary`, `btn-ghost`), `src/components/brand/` and `src/features/books/components/`.

### Logo

- **Seal** (`Seal`): a bookplate seal on a 64×64 grid: a hexagonal gallery around an open book. Full seal (three rings, hexagon, book) from 40 px up; below 40 px the small variant (one heavy ring, a larger book, no hexagon) so it stays legible down to 16 px.
- **Wordmark** (`Wordmark`): spaced capitals B A B E L on a 252×72 grid, the A without a crossbar and with a diamond in its counter, closed by a colophon rule with a hexagon. The letters are SVG paths, not text, so it looks the same on every OS.
- **Lockup** (`Lockup`): seal + wordmark on a 336×72 grid. It is the logo of the app header and the public home. Accessible name "Babel": the SVG has `role="img"` and `aria-label="Babel"`, inner shapes are `aria-hidden`. When it links home, the link's name comes from that label.
- **Color**: all shapes are `currentColor`; the diamond and hexagon of the wordmark are the only accent (`tone="paper"`: `--color-accent`; `tone="ink"`: `--color-accent-on-ink`; `tone="oxblood"`: `currentColor`, because accent on accent disappears).
- **On paper**: text color `--color-ink`, `tone="paper"`. **On ink**: text color `--color-paper`, `tone="ink"`. **On oxblood** (`--color-accent` panel): text color `--color-paper`, `tone="oxblood"`.
- **Clear space**: free space equal to the height of the B on every side of the wordmark and lockup (32/72 of its height); half of the seal's diameter around the seal alone.
- **Minimum size**: lockup and wordmark 160 px wide (the thin rule and diamond disappear below that); below 160 px use the seal alone. Seal alone at 16 px (favicon) and 32 px uses the small variant; at 64 px and up, the full seal.
- **Favicon**: `src/app/icon.svg` is the small seal in paper on an oxblood rounded square (legible on light and dark tabs); `src/app/favicon.ico` carries the same mark at 16, 32 and 48 px for browsers that do not read SVG icons.

### Buttons

- **Primary** (`btn-primary`): `accent` background, `on-accent` text, `radius-control`, min-height 44px, padding 0 `s5`, sans 600 14px uppercase with tracking .14em, no wrapping; hover `accent-hover`. Used for "Add book", "Create account", "Go to your library". At ≤760px the header "Add book" is a 44px square showing "+" (the label stays for screen readers).
- **Ghost** (`btn-ghost`): same type and size, transparent, 1px `ink` border; hover turns text and border `accent`. Used for "Sign in" (home) and "Clear filters".

### Library

- **Header**: 3-column grid (lockup, search, action), gap `s6`, padding `s5` × `s8`, 1px `line` bottom border. The lockup (240px wide) links to `/library`. "Sign out" is a quiet sans `muted` text button that goes `accent` on hover. At ≤760px: two columns; row 1 is the lockup (160px) and Sign out, row 2 the search and the "+" button; padding `s4` × `s5`.
- **Search field**: `radius-control`, `surface` background, 1px `line` border, serif text, min-height 44px, padding `s3` × `s5`, placeholder `muted`, max width 440px, centered, with a visually hidden label.
- **Segmented pill filter**: track is a pill on `band` with `s1` padding and gap. Each chip: pill, min-height 44px, padding 0 `s4`, sans 14px, `muted` text; hover `ink` text; `aria-pressed="true"` is `ink` background with `paper` text. Content is icon (status groups only) + label + count (12px, tabular, 80% opacity). A small sans uppercase `label` group caption (600, tracking .16em) precedes each track. Toolbar is one row between 1px `line` borders (`s3` vertical padding), with the meta (count, separator, sort) pushed right. Below 760px groups stack and the track scrolls with a fade when it overflows.
- **Status icons**: 16×16 viewBox, `currentColor`, shown at 14px in chips and 12px in captions. Pending: empty circle (`cx 8 cy 8 r 6.25`, stroke 1.5, no fill). Reading: same circle plus a filled right half `M8 1.75a6.25 6.25 0 0 1 0 12.5z`. Finished: circle filled with `currentColor`.
- **Reading band**: `band` background, `radius-band`, padding `s6` `s6` `s5`, bottom margin `s8`. Section head "Reading · N" (serif 28px weight 500, count `muted`) with the sans subtitle "In your hands right now". Horizontal scroll list (snap start, gap `s7`) of 240px covers (168px at ≤760px, where the band goes full-bleed with no radius). Caption: title 20px serif, author 14px sans `muted`, format line 12px sans uppercase `muted`.
- **Cover card + caption**: masonry grid, shortest column first, gap 34px (17px under 600px wide), min column 190px, 2+ columns; each cover keeps its real aspect ratio. Cover: `radius-cover`, spine gradient (`rgba(0,0,0,.22)` to transparent at 3.5%, `rgba(255,255,255,.07)` at 4.5%, transparent at 7.5%), `shadow-cover-edge`; hover lifts 4px with `shadow-cover-hover`. Caption (padding-top `s3`): title serif 17px, clamped to 2 lines; below it a row with status icon (12px), author (sans 13px `muted`, ellipsis) and, only when digital, the Digital tag. The grid lists non-reading books only.
- **Digital tag**: pill, 1px `line` border, sans 11px `muted`, padding 3px 6px, text "Digital". Shown only for digital books.
- **Empty state**: centered, padding `s8` vertical, serif 22px message ("Your library is empty" with a primary "Add book", or "No books match these filters." with a ghost "Clear filters").
- **Public home**: the lockup (380px wide, inside the `h1`), the tagline in `muted`, then "Sign in" (ghost) and "Create account" (primary), or "Go to your library" when signed in.
- **Sign-in, sign-up and add-book screens** still use the previous form styling (pill fields, `ink` buttons) and are restyled in later tasks (`brand/01-ex-libris.html` section 4; `add-book/03-single-card.html`).
