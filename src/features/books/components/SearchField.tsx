"use client";

import { useState } from "react";
import { useFilters } from "./use-filters";

export function SearchField() {
  const [{ q }, update] = useFilters();
  const [text, setText] = useState(q);
  const [seen, setSeen] = useState(q);
  // The URL is the source of truth (back/forward, Clear filters): follow it when it changes.
  if (q !== seen) {
    setSeen(q);
    setText(q);
  }
  return (
    <div role="search" className="relative w-full min-w-0 min-[760px]:w-[min(420px,100%)]">
      <label htmlFor="q" className="sr-only">
        Search titles and authors
      </label>
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" className="pointer-events-none absolute top-1/2 left-s3 -translate-y-1/2 text-muted">
        <circle cx="7" cy="7" r="5" />
        <path d="m11 11 3.5 3.5" />
      </svg>
      <input
        id="q"
        type="search"
        autoComplete="off"
        placeholder="Search titles and authors"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          update({ q: e.target.value }, "replace");
        }}
        className="min-h-11 w-full rounded-lg border border-line bg-band/60 py-s2 pr-s3 pl-10 font-sans text-meta text-ink max-[760px]:text-[16px] color-fade placeholder:text-muted focus-visible:outline-offset-0"
      />
    </div>
  );
}
