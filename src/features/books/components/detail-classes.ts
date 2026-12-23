// Class strings of the book detail (design/system.md "Book detail"), shared by its server and client parts.

/** Segmented track of the status and format pills (the artboard's pill, not the add-book chip). */
export const PILL_TRACK = "inline-flex flex-wrap gap-s1 rounded-pill bg-band p-s1 max-[760px]:flex";
const PILL =
  "inline-flex min-h-11 cursor-pointer items-center gap-s2 whitespace-nowrap rounded-pill border-0 px-s4 font-sans text-meta text-muted color-fade hover:text-ink max-[760px]:flex-1 max-[760px]:justify-center max-[760px]:px-s2";
/** A pill that is a button (status form): `aria-pressed` is the selected one. */
export const PILL_BUTTON = `${PILL} bg-transparent aria-pressed:bg-ink aria-pressed:text-paper focus-visible:outline-offset-1`;
/** A pill that wraps a radio input (edit form). */
export const PILL_RADIO = `${PILL} has-[:checked]:bg-ink has-[:checked]:text-paper has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-accent-on-ink`;

/** The two columns of the detail: cover plate | bookplate. */
export const SPREAD = "grid grid-cols-[5fr_7fr] items-start max-[760px]:grid-cols-1";
/** The cover with the library's spine gradient and edge. */
export const COVER =
  "relative block w-full overflow-hidden rounded-cover bg-band shadow-cover-hover " +
  "after:absolute after:inset-0 after:rounded-cover after:shadow-cover-edge after:content-[''] " +
  "after:bg-[linear-gradient(90deg,rgba(0,0,0,.22),rgba(0,0,0,0)_3.5%,rgba(255,255,255,.07)_4.5%,rgba(255,255,255,0)_7.5%)]";
const PLATE = "relative flex min-w-0 flex-col items-center gap-s5 rounded-band border max-[760px]:p-s5";
/** The cover plate: a `band` panel with an inner hairline frame. */
export const PLATE_VIEW = `${PLATE} border-line bg-band before:pointer-events-none before:absolute before:inset-s3 before:border before:border-line before:content-['']`;
/** The plate while editing: dashed `muted` border on `surface`, no frame. */
export const PLATE_EDIT = `${PLATE} border-dashed border-muted bg-surface`;
/** The bookplate: a `surface` card with an ink border and an inner ink frame, 8px in. */
export const BOOKPLATE =
  "relative min-w-0 rounded-band border border-ink bg-surface p-s6 after:pointer-events-none after:absolute after:inset-2 after:border after:border-ink after:content-[''] max-[760px]:p-s5";
