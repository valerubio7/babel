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
    <div role="search" className="w-full min-w-0 justify-self-center min-[761px]:w-[min(440px,100%)]">
      <label htmlFor="q" className="sr-only">
        Search titles and authors
      </label>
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
        className="min-h-11 w-full rounded-control border border-line bg-surface px-s5 py-s3 text-ink placeholder:text-muted"
      />
    </div>
  );
}
