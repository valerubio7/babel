"use client";

import { useSearchParams } from "next/navigation";
import { toQuery, parseFilters, type Filters } from "../filters";

/**
 * Filters live in the URL. Next syncs native history calls with useSearchParams, so this updates the
 * address and every reader without a reload: push for pills (back/forward restore them), replace while typing.
 */
export function useFilters() {
  const filters = parseFilters(useSearchParams());
  const update = (next: Partial<Filters>, mode: "push" | "replace" = "push") => {
    const url = `${window.location.pathname}${toQuery({ ...filters, ...next })}`;
    window.history[mode === "push" ? "pushState" : "replaceState"](null, "", url);
  };
  return [filters, update] as const;
}
