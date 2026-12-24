"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { justifyRows, stackRows } from "../grid-layout";

type Placed = { x: number; y: number };
type Item = { id: string; coverWidth: number; coverHeight: number };

/**
 * Cards in DOM (date) order. Server render and first paint are a plain CSS grid; once the container
 * width is known the cards are laid out in justified rows (positioned absolutely with transform), so the
 * screen reads in date order, left to right. Cover ratios come from the stored dimensions, so widths
 * are known before images load; card heights (cover + caption) are measured.
 */
export function CoverGrid<T extends Item>({ items, zoom, renderItem }: { items: T[]; zoom: number; renderItem: (item: T, index: number) => ReactNode }) {
  const list = useRef<HTMLUListElement>(null);
  const [width, setWidth] = useState(0);
  const [fonts, setFonts] = useState(0);
  const [placed, setPlaced] = useState<{ byId: Map<string, Placed>; height: number } | null>(null);
  // Ids that already sit at their final spot: only those animate (a card that just appeared must not fly in from 0,0).
  const [settled, setSettled] = useState<Set<string>>(new Set());
  // Ids that appeared with the last filter/search change (never on first placement: server-rendered cards stay visible); they fade in.
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const shownIds = useRef<Set<string> | null>(null);
  const key = items.map((i) => i.id).join();
  const rows = useMemo(
    () => (width ? justifyRows(items.map((i) => i.coverWidth / i.coverHeight), width, zoom) : null),
    [key, width, zoom], // eslint-disable-line react-hooks/exhaustive-deps -- `key` stands for the visible items; ratios never change per id.
  );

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
    if (!el || !rows) return;
    const cards = [...el.children] as HTMLElement[];
    const { ys, height } = stackRows(rows.slots, cards.map((c) => c.offsetHeight), rows.gap);
    setPlaced({ byId: new Map(cards.map((c, i) => [c.dataset.id!, { x: rows.slots[i].x, y: ys[i] }])), height });
    // Transitions start only after the first paint at the final spot.
    const ids = cards.map((c) => c.dataset.id!);
    const before = shownIds.current;
    shownIds.current = new Set(ids);
    if (before && ids.some((id) => !before.has(id))) setFresh(new Set(ids.filter((id) => !before.has(id))));
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => setSettled(new Set(ids))));
    return () => cancelAnimationFrame(frame);
    // `rows` covers the visible set and the width; `fonts` a late font swap.
  }, [rows, fonts]);

  return (
    <ul
      ref={list}
      className={rows ? "relative" : "grid grid-cols-2 items-start gap-[17px] min-[600px]:grid-cols-[repeat(auto-fill,minmax(190px,1fr))] min-[600px]:gap-[34px]"}
      style={rows ? { height: placed?.height } : undefined}
    >
      {items.map((item, i) => {
        const pos = placed?.byId.get(item.id);
        return (
          <li
            key={item.id}
            data-id={item.id}
            className={rows ? `absolute top-0 left-0 ${fresh.has(item.id) ? "animate-fade-in " : ""}${settled.has(item.id) ? "transition-transform duration-(--duration-layout) ease-layout motion-reduce:transition-none" : ""}` : undefined}
            style={rows ? { width: rows.slots[i].width, transform: pos ? `translate(${pos.x}px, ${pos.y}px)` : undefined } : undefined}
          >
            {renderItem(item, i)}
          </li>
        );
      })}
    </ul>
  );
}
