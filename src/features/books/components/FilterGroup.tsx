"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

export type Option<V extends string> = { value: V; label: string; count?: number; icon?: ReactNode };

/** Segmented pill filter. Buttons with aria-pressed; on narrow screens the track scrolls and fades when it overflows. */
export function FilterGroup<V extends string>({
  name,
  label,
  caption,
  options,
  value,
  onChange,
}: {
  name: string;
  label: string;
  caption: string;
  options: Option<V>[];
  value: V;
  onChange: (value: V) => void;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const check = () => setMore(el.scrollWidth > el.clientWidth + 1);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div role="group" aria-label={label} className="flex min-w-0 items-center gap-s3 max-[760px]:flex-col max-[760px]:items-stretch max-[760px]:gap-s1">
      <span aria-hidden="true" className="font-sans text-label font-semibold uppercase tracking-[.16em] text-muted">
        {caption}
      </span>
      <div
        ref={track}
        className={`flex gap-s1 rounded-pill bg-band p-s1 max-[760px]:w-fit max-[760px]:max-w-full max-[760px]:overflow-x-auto max-[760px]:[scrollbar-width:none] max-[760px]:[&::-webkit-scrollbar]:hidden ${more ? "max-[760px]:[mask-image:linear-gradient(90deg,#000_calc(100%-32px),transparent)]" : ""}`}
      >
        {options.map((o) => (
          <button
            key={o.value}
            id={`${name}-${o.value}`}
            type="button"
            aria-pressed={o.value === value}
            onClick={() => onChange(o.value)}
            className="inline-flex min-h-11 cursor-pointer items-center gap-s2 whitespace-nowrap rounded-pill font-sans px-s4 text-meta text-muted hover:text-ink focus-visible:outline-offset-1 aria-pressed:bg-ink aria-pressed:text-paper"
          >
            {o.icon}
            {o.label}
            {o.count !== undefined && <span className="text-label tabular-nums opacity-80">{o.count}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}
