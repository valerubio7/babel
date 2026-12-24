const GAP = 34;
// Cover height a row aims for (230 under 600px wide); full rows shrink a little to fill the width exactly.
const TARGET = 400;
const SMALL_TARGET = 230;

export type Slot = { x: number; width: number; row: number };

/**
 * Justified rows: cards stay in date (DOM) order, left to right, and each cover keeps its ratio (width / height).
 * Cards join a row until it would pass the container width at the target height; then the row's cover
 * height shrinks so it fills the width exactly. The last row keeps the target height, left-aligned.
 */
export function justifyRows(ratios: number[], width: number) {
  const small = width < 600;
  const gap = small ? Math.round(GAP / 2) : GAP;
  const target = small ? SMALL_TARGET : TARGET;
  const slots: Slot[] = [];
  let start = 0;
  let sum = 0;
  const close = (end: number, height: number, row: number) => {
    let x = 0;
    for (let i = start; i < end; i++) {
      const w = ratios[i] * height;
      slots.push({ x: Math.round(x), width: w, row });
      x += w + gap;
    }
  };
  for (let i = 0, row = 0; i < ratios.length; i++) {
    sum += ratios[i];
    const gaps = gap * (i - start);
    if (sum * target + gaps >= width) {
      close(i + 1, (width - gaps) / sum, row++);
      start = i + 1;
      sum = 0;
    } else if (i === ratios.length - 1) close(i + 1, target, row);
  }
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
