"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { columnsFor, placeColumns } from "../masonry-layout";

type Placed = { x: number; y: number };

/**
 * Cards in DOM (chronological) order. Server render and first paint are a plain CSS grid; once the
 * container width is known the cards are positioned absolutely with transform, shortest column first.
 * Cover ratios come from the width/height attributes, so heights are stable before images load.
 */
export function Masonry<T extends { id: string }>({ items, renderItem }: { items: T[]; renderItem: (item: T, index: number) => ReactNode }) {
  const list = useRef<HTMLUListElement>(null);
  const [width, setWidth] = useState(0);
  const [fonts, setFonts] = useState(0);
  const [placed, setPlaced] = useState<{ byId: Map<string, Placed>; height: number } | null>(null);
  // Ids that already sit at their final spot: only those animate (a card that just appeared must not fly in from 0,0).
  const [settled, setSettled] = useState<Set<string>>(new Set());
  // Ids that appeared with the last filter/search change (never on first placement: server-rendered cards stay visible); they fade in.
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const shownIds = useRef<Set<string> | null>(null);
  const cols = width ? columnsFor(width) : null;
  const key = items.map((i) => i.id).join();

  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    // Caption heights depend on the font; measure again once it is loaded.
    document.fonts?.ready.then(() => setFonts((n) => n + 1));
  }, []);

  useLayoutEffect(() => {
    const el = list.current;
    if (!el || !cols) return;
    const cards = [...el.children] as HTMLElement[];
    const { positions, height } = placeColumns(cards.map((c) => c.offsetHeight), cols);
    setPlaced({ byId: new Map(cards.map((c, i) => [c.dataset.id!, positions[i]])), height });
    // Transitions start only after the first paint at the final spot.
    const ids = cards.map((c) => c.dataset.id!);
    const before = shownIds.current;
    shownIds.current = new Set(ids);
    if (before && ids.some((id) => !before.has(id))) setFresh(new Set(ids.filter((id) => !before.has(id))));
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => setSettled(new Set(ids))));
    return () => cancelAnimationFrame(frame);
    // `key` covers the visible set; `cols` the width; `fonts` a late font swap.
  }, [key, cols?.cols, cols?.colWidth, fonts]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <ul
      ref={list}
      className={cols ? "relative" : "grid grid-cols-2 items-start gap-[17px] min-[600px]:grid-cols-[repeat(auto-fill,minmax(190px,1fr))] min-[600px]:gap-[34px]"}
      style={cols ? { height: placed?.height } : undefined}
    >
      {items.map((item, i) => {
        const pos = placed?.byId.get(item.id);
        return (
          <li
            key={item.id}
            data-id={item.id}
            className={cols ? `absolute top-0 left-0 ${fresh.has(item.id) ? "animate-fade-in " : ""}${settled.has(item.id) ? "transition-transform duration-(--duration-layout) ease-layout motion-reduce:transition-none" : ""}` : undefined}
            style={cols ? { width: cols.colWidth, transform: pos ? `translate(${pos.x}px, ${pos.y}px)` : undefined } : undefined}
          >
            {renderItem(item, i)}
          </li>
        );
      })}
    </ul>
  );
}
