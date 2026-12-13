# Babel design system

Source of truth for tokens: `src/app/globals.css` (Tailwind v4 `@theme`). Component rules come from `design/library/07-gallery-reading.html` (chosen direction; 01–06 are alternatives). No dark mode.

## Colors

| Token | Value | Usage | Source |
| --- | --- | --- | --- |
| `--color-paper` | `#f4f1ea` | Page background | `src/app/globals.css` |
| `--color-surface` | `#fbf9f4` | Search field background (artboard `--paper-2`) | `src/app/globals.css` |
| `--color-band` | `#ebe5d6` | Reading band and segmented filter track (artboard `--tint`) | `src/app/globals.css` |
| `--color-ink` | `#1d1b18` | Text, primary button, active chip, focus ring | `src/app/globals.css` |
| `--color-ink-hover` | `#3a362f` | Primary button hover | `src/app/globals.css` |
| `--color-muted` | `#5f584e` | Secondary text, placeholders, labels, inactive chips | `src/app/globals.css` |
| `--color-line` | `#d9d3c6` | Borders, dividers, Digital tag outline | `src/app/globals.css` |

Focus: `:focus-visible` is a 2px solid `--color-ink` outline, 3px offset (1px on chips, 8px on cards). Status icons and cover colors are the only other colors; cover colors are per-book data, not tokens.

## Typography

| Token | Value | Usage | Source |
| --- | --- | --- | --- |
| `--font-serif` | `"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif` | Wordmark, titles, captions, cover titles | `src/app/globals.css` |
| `--font-sans` | `system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", sans-serif` | Body, UI, buttons, labels | `src/app/globals.css` |

System stacks only; no web fonts.

| Token | Value | Usage | Source |
| --- | --- | --- | --- |
| `--text-wordmark` | `30px` | Wordmark (italic, line-height 1, tracking -0.01em) | `src/app/globals.css` |
| `--text-title` | `46px` | Page title h1 (line-height 1.05, tracking -0.02em) | `src/app/globals.css` |
| `--text-title-sm` | `34px` | Page title at ≤760px | `src/app/globals.css` |
| `--text-section` | `28px` | Section titles h2 (line-height 1.1, tracking -0.01em) | `src/app/globals.css` |
| `--text-section-sm` | `24px` | Section title at ≤760px | `src/app/globals.css` |
| `--text-empty` | `22px` | Empty-state message (line-height 1.3) | `src/app/globals.css` |
| `--text-hero` | `20px` | Reading band caption title | `src/app/globals.css` |
| `--text-caption-title` | `17px` | Grid caption title (line-height 1.25) | `src/app/globals.css` |
| `--text-body` | `15px` | Body text (line-height 1.5) | `src/app/globals.css` |
| `--text-meta` | `14px` | Buttons, chips, band author, section subtitle, toolbar meta | `src/app/globals.css` |
| `--text-caption` | `13px` | Grid caption author | `src/app/globals.css` |
| `--text-label` | `12px` | Group labels (uppercase, tracking .12em), chip counts, band format line | `src/app/globals.css` |
| `--text-tag` | `11px` | Digital tag (line-height 1, tracking .04em) | `src/app/globals.css` |

Numbers in counts use `font-variant-numeric: tabular-nums`.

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
| `--radius-pill` | `999px` | Search field, buttons, chips, segmented track, Digital tag | `src/app/globals.css` |
| `--radius-band` | `6px` | Reading band (0 at ≤760px) | `src/app/globals.css` |
| `--radius-cover` | `2px 3px 3px 2px` | Book cover (spine side slightly tighter) | `src/app/globals.css` |

## Shadows

| Token | Value | Usage | Source |
| --- | --- | --- | --- |
| `--shadow-cover-edge` | `inset 0 0 0 1px rgba(0, 0, 0, 0.08)` | Resting cover edge | `src/app/globals.css` |
| `--shadow-cover-hover` | `inset 0 0 0 1px rgba(0, 0, 0, 0.08), 0 14px 24px -14px rgba(40, 30, 10, 0.45)` | Cover on card hover/focus (with translateY(-4px)) | `src/app/globals.css` |

## Motion

| Token | Value | Usage | Source |
| --- | --- | --- | --- |
| `--duration-hover` | `0.25s` | Cover lift (transform, box-shadow) | `src/app/globals.css` |
| `--duration-layout` | `0.5s` | Masonry card repositioning (transform) after the first render | `src/app/globals.css` |
| `--ease-hover` | `ease` | Cover lift | `src/app/globals.css` |
| `--ease-layout` | `cubic-bezier(0.2, 0.75, 0.2, 1)` | Masonry repositioning | `src/app/globals.css` |

- Cover hover: `translateY(-4px)` plus `--shadow-cover-hover`, using `--duration-hover` / `--ease-hover`.
- Masonry cards animate `transform` with `--duration-layout` / `--ease-layout`, enabled only after first paint.
- `prefers-reduced-motion: reduce`: all card and cover transitions are disabled (`transition: none`).

## Component rules

Source: `design/library/07-gallery-reading.html`.

- **Header**: 3-column grid (wordmark, search, action), gap `s6`, padding `s5` × `s8`, 1px `line` bottom border. Wordmark is serif italic 30px in `ink`, no underline. At ≤760px: two columns, search moves to its own row, padding `s4` × `s5`.
- **Search field**: pill, `surface` background, 1px `line` border, min-height 44px, padding `s3` × `s5`, placeholder `muted`, max width 440px, centered, with a visually hidden label.
- **Primary button "Add book"**: pill, `ink` background, `paper` text, 600 14px, min-height 44px, padding 0 `s5`, leading "+" (`aria-hidden`), hover `ink-hover`. Ghost variant (e.g. "Clear filters"): transparent, 1px `ink` border.
- **Segmented pill filter**: track is a pill on `band` with `s1` padding and gap. Each chip: pill, min-height 44px, padding 0 `s4`, 14px, `muted` text; hover `ink` text; `aria-pressed="true"` is `ink` background with `paper` text. Content is icon (status groups only) + label + count (12px, tabular, 80% opacity). A small uppercase `label` group caption precedes each track. Toolbar is one row between 1px `line` borders (`s3` vertical padding), with the meta (count, separator, sort) pushed right. Below 760px groups stack and the track scrolls with a fade when it overflows.
- **Status icons**: 16×16 viewBox, `currentColor`, shown at 14px in chips and 12px in captions. Pending: empty circle (`cx 8 cy 8 r 6.25`, stroke 1.5, no fill). Reading: same circle plus a filled right half `M8 1.75a6.25 6.25 0 0 1 0 12.5z`. Finished: circle filled with `currentColor`.
- **Reading band**: `band` background, `radius-band`, padding `s6` `s6` `s5`, bottom margin `s8`. Section head "Reading · N" (serif 28px, count `muted`) with subtitle "In your hands right now". Horizontal scroll list (snap start, gap `s7`) of 240px covers (168px at ≤760px, where the band goes full-bleed with no radius). Caption: title 20px serif, author 14px `muted`, format line 12px uppercase `muted`.
- **Cover card + caption**: masonry grid, shortest column first, gap 34px (17px under 600px wide), min column 190px, 2+ columns; each cover keeps its real aspect ratio. Cover: `radius-cover`, spine gradient (`rgba(0,0,0,.22)` to transparent at 3.5%, `rgba(255,255,255,.07)` at 4.5%, transparent at 7.5%), `shadow-cover-edge`; hover lifts 4px with `shadow-cover-hover`. Caption (padding-top `s3`): title serif 17px, clamped to 2 lines; below it a row with status icon (12px), author (13px `muted`, ellipsis) and, only when digital, the Digital tag. The grid lists non-reading books only.
- **Digital tag**: pill, 1px `line` border, 11px `muted`, padding 3px 6px, text "Digital". Shown only for digital books.
- **Empty state**: centered, padding `s8` vertical, serif 22px message "No books match these filters." and a ghost "Clear filters" button.
- **Add-book screen** (`/library/new`, no artboard; built from the rules above): same header without search or "Add book"; "← Your library" back link (44px target, `muted`), serif page title, a pill search field with a `label`-style caption ("Search by title or ISBN") and a primary "Search" button. Edition cards reuse the cover treatment (2:3 box, `radius-cover`, spine gradient, edge shadow, hover lift) with a serif 17px title and 13px `muted` authors; the picked card gets a 2px `ink` outline. The edit form sits beside a large cover preview (stacked, cover first, at ≤760px). Field captions use the uppercase `label` style; status and format are radio groups drawn as the segmented pill track (status chips carry the status icon); the checked chip is `ink` on `paper`. Field errors are 14px `ink` text under the field (field border goes `ink`); a form error is an `ink`-bordered box at the top with `role="alert"`. The image field ("Cover image", required, on the manual form; "Use my own image instead", optional, on the picked form) is a native file input with a pill ghost button, a `muted` 14px hint under it, and updates the large preview with the chosen file; the manual form's preview is an empty cover box ("Your cover image"). "Add it manually" is an underlined text link under the results and in the no-results state. After an error the form tells the person to choose the file again. "Save book" is the primary pill (full width at ≤760px) and reads "Saving…" while pending.
