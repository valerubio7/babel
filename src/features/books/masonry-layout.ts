const GAP = 34;
const MIN_COL = 190;

export type Columns = { cols: number; gap: number; colWidth: number };

export function columnsFor(width: number): Columns {
  const gap = width < 600 ? Math.round(GAP / 2) : GAP;
  const cols = Math.max(2, Math.floor((width + gap) / (MIN_COL + gap)));
  return { cols, gap, colWidth: (width - gap * (cols - 1)) / cols };
}

/** Shortest-column-first: each card (in DOM order) goes to the shortest column; only positions change. */
export function placeColumns(heights: number[], { cols, gap, colWidth }: Columns) {
  const colHeights = new Array<number>(cols).fill(0);
  const positions = heights.map((h) => {
    let c = 0;
    for (let i = 1; i < cols; i++) if (colHeights[i] < colHeights[c] - 0.5) c = i;
    const pos = { x: Math.round(c * (colWidth + gap)), y: Math.round(colHeights[c]) };
    colHeights[c] += h + gap;
    return pos;
  });
  return { positions, height: heights.length ? Math.max(...colHeights) - gap : 0 };
}
