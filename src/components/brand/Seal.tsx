/** The bookplate seal: a hexagonal gallery (Borges' library) around an open book. Drawn on a 64×64 grid. */

// Full seal: three rings, the hexagon, and the book.
const FULL_RINGS =
  "M32 2a30 30 0 1 0 0 60a30 30 0 1 0 0-60zM32 4.8a27.2 27.2 0 1 1 0 54.4a27.2 27.2 0 1 1 0-54.4zM32 7.8a24.2 24.2 0 1 0 0 48.4a24.2 24.2 0 1 0 0-48.4zM32 15L46.72 23.5V40.5L32 49L17.28 40.5V23.5z";
const FULL_BOOK =
  "M31 27.5C28 25.6 24.5 25.2 21 26V39.5C24.5 38.7 28 39.2 31 41zM33 27.5C36 25.6 39.5 25.2 43 26V39.5C39.5 38.7 36 39.2 33 41z";
// Small seal (< 40 px): one heavy ring and a larger book; the hairline rings and the hexagon would clog.
const SMALL_RING = "M32 2a30 30 0 1 0 0 60a30 30 0 1 0 0-60zM32 6.4a25.6 25.6 0 1 1 0 51.2a25.6 25.6 0 1 1 0-51.2z";
const SMALL_BOOK =
  "M30.4 21.6C26.6 18.8 21.4 18.2 16.4 19.6V44C21.4 42.8 26.6 43.6 30.4 46.6zM33.6 21.6C37.4 18.8 42.6 18.2 47.6 19.6V44C42.6 42.8 37.4 43.6 33.6 46.6z";

/** The seal's shapes, `currentColor`, for use inside another `<svg>` (viewBox 0 0 64 64). */
export function SealShapes({ small = false }: { small?: boolean }) {
  return (
    <g aria-hidden="true" fill="currentColor">
      <path fillRule="evenodd" d={small ? SMALL_RING : FULL_RINGS} />
      <path d={small ? SMALL_BOOK : FULL_BOOK} />
    </g>
  );
}

/** `size` is the width and height in px. Below 40 px it switches to the small variant unless `small` says otherwise. */
export function Seal({ size = 64, small = size < 40, className }: { size?: number; small?: boolean; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="Babel" className={`block flex-none ${className ?? ""}`}>
      <SealShapes small={small} />
    </svg>
  );
}
