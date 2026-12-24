"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toQuery, parseFilters, type Filters } from "../filters";

/**
 * Filters live in the URL. Next syncs native history calls with useSearchParams, so this updates the
 * address and every reader without a reload: push for pills (back/forward restore them), replace while typing.
 */
export function useFilters() {
  const live = parseFilters(useSearchParams());
  // The book window keeps the library mounted behind it while the URL is /library/<id>: hold the filters it had, instead of reading that URL's (empty or unrelated) query.
  // Loaded straight onto that URL (a refresh, a new tab) there were none: start from the defaults, since `?q=` there is the window's own search.
  const onLibrary = usePathname() === "/library";
  const [kept, setKept] = useState(onLibrary ? live : parseFilters(new URLSearchParams()));
  if (onLibrary && toQuery(live) !== toQuery(kept)) setKept(live);
  const filters = onLibrary ? live : kept;
  const update = (next: Partial<Filters>, mode: "push" | "replace" = "push") => {
    const url = `${window.location.pathname}${toQuery({ ...filters, ...next })}`;
    window.history[mode === "push" ? "pushState" : "replaceState"](null, "", url);
  };
  return [filters, update] as const;
}
