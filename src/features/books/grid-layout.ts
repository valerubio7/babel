const GAP = 34;
// Cover height a row aims for (230 under 600px wide); full rows end up as close to it as the covers allow.
const TARGET = 450;
const SMALL_TARGET = 230;
/** Cover size steps of the library's zoom buttons, as factors of the target height; 1 is the default. */
export const ZOOM = [0.6, 0.75, 0.9, 1, 1.15, 1.3];
export const DEFAULT_ZOOM = ZOOM.indexOf(1);

/** The zoom level saved in the browser, or the default when it is missing or not a valid index. */
export function zoomLevel(stored: string | null) {
  const level = stored === null || stored.trim() === "" ? NaN : Number(stored);
  return Number.isInteger(level) && level >= 0 && level < ZOOM.length ? level : DEFAULT_ZOOM;
}

export type Slot = { x: number; width: number; row: number };

/**
 * Justified rows: cards stay in date (DOM) order, left to right, and each cover keeps its ratio (width / height).
 * When the next card would pass the container width at the target height, the row either takes it (and
 * shrinks) or leaves it for the next row (and grows), whichever height is closer to the target; either way
 * the row then fills the width exactly. The last row keeps the target height, left-aligned. `zoom` scales the target.
 */
export function justifyRows(ratios: number[], width: number, zoom = 1) {
  const small = width < 600;
  const gap = small ? Math.round(GAP / 2) : GAP;
  const target = (small ? SMALL_TARGET : TARGET) * zoom;
  const slots: Slot[] = [];
  let row = 0;
  let start = 0;
  let sum = 0;
  // Row height that makes cards start..end-1 (ratio sum `total`) fill the width exactly.
  const fit = (end: number, total: number) => (width - gap * (end - start - 1)) / total;
  const close = (end: number, height: number) => {
    let x = 0;
    for (let i = start; i < end; i++) {
      const w = ratios[i] * height;
      slots.push({ x: Math.round(x), width: w, row });
      x += w + gap;
    }
    row++;
    start = end;
    sum = 0;
  };
  for (let i = 0; i < ratios.length; i++) {
    if ((sum + ratios[i]) * target + gap * (i - start) < width) {
      sum += ratios[i];
      continue;
    }
    const taking = fit(i + 1, sum + ratios[i]);
    const leaving = i > start ? fit(i, sum) : Infinity;
    if (Math.abs(leaving - target) < Math.abs(taking - target)) {
      close(i, leaving);
      i--; // card i opens the next row
    } else close(i + 1, taking);
  }
  if (start < ratios.length) close(ratios.length, target);
  return { gap, slots };
}

/** Rows stack top to bottom; each is as tall as its tallest card (captions can wrap to one or two lines). */
export function stackRows(slots: Slot[], heights: number[], gap: number) {
  const ys: number[] = [];
  let y = 0;
  let rowHeight = 0;
  slots.forEach((s, i) => {
    if (i > 0 && s.row !== slots[i - 1].row) {
      y += rowHeight + gap;
      rowHeight = 0;
    }
    ys.push(Math.round(y));
    rowHeight = Math.max(rowHeight, heights[i]);
  });
  return { ys, height: slots.length ? Math.round(y + rowHeight) : 0 };
}
