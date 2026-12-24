import { useSyncExternalStore } from "react";
import { zoomLevel } from "../grid-layout";

const KEY = "babel:cover-zoom";
const listeners = new Set<() => void>();
// This visit's choice; it wins over storage so the level still changes when storage is blocked or full.
let chosen: string | null = null;

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => void listeners.delete(cb);
};
const read = () => {
  if (chosen !== null) return chosen;
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null; // storage blocked: the default
  }
};

/** The library's zoom level, remembered per browser. The server render uses the default. */
export function useCoverZoom() {
  const level = zoomLevel(useSyncExternalStore(subscribe, read, () => null));
  const change = (next: number) => {
    chosen = String(next);
    try {
      localStorage.setItem(KEY, chosen);
    } catch {
      // blocked or full: the level still applies to this visit
    }
    listeners.forEach((l) => l());
  };
  return [level, change] as const;
}
