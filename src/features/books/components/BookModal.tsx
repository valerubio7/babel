"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { useBookFlight } from "./use-book-flight";

/** id of the library behind the window (see the library layout). */
export const BACKGROUND_ID = "library-root";

type NavigationApi = { currentEntry: { index: number } | null; entries(): { url: string | null }[] };
const navigationApi = () => (window as { navigation?: NavigationApi }).navigation;
/** Position of the current history entry (Navigation API), or undefined where the browser lacks it. */
const entryIndex = () => navigationApi()?.currentEntry?.index;
/** Is the entry at `index` the library itself? A window opened by a click has it just before; a fresh tab has nothing there, and a shared link may have any page. */
const isLibraryEntry = (index: number) => {
  const url = navigationApi()?.entries()[index]?.url;
  return !!url && new URL(url).pathname === "/library";
};

/**
 * The floating window over the still-mounted library (a book, or the add form; `label` is the top bar text). A dialog named by its title; focus starts on Close and goes back to the card that opened it;
 * the library behind is inert; Esc, Close and a click outside leave. `locked` (a layer such as the delete confirmation is open) makes the header inert too.
 */
export function BookModal({ titleId, label = "Book detail", locked, children }: { titleId: string; label?: string; locked: boolean; children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const dialog = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const opener = useRef<Element | null>(null);
  const opened = useRef<number>(undefined); // Navigation API index of the window's first entry

  // Leaving goes back to the library entry the window was opened from, past every entry it pushed since (edit, search, a saved edit's redirect).
  // The Navigation API knows the position and whether that entry is the library; if it is not (a fresh tab or a refresh, a shared link), go to /library.
  // Without the API: one step back, or /library when there is no history to go back to.
  const leave = () => {
    const index = entryIndex();
    if (index !== undefined && opened.current !== undefined) {
      if (isLibraryEntry(opened.current - 1)) window.history.go(opened.current - 1 - index);
      else router.push("/library");
    } else if (window.history.length > 1) router.back();
    else router.push("/library");
  };

  useBookFlight(); // the clicked book flies in and back out; declared before the focus effect so it reads the card while it still has focus

  useEffect(() => {
    opener.current = document.activeElement;
    const href = opener.current?.getAttribute("href"); // a saved edit re-renders the grid: the card may be a new element by the time the window closes
    opened.current = entryIndex();
    const background = document.getElementById(BACKGROUND_ID);
    background?.setAttribute("inert", "");
    return () => {
      background?.removeAttribute("inert");
      const card = opener.current?.isConnected ? opener.current : href && document.querySelector(`a[href="${CSS.escape(href)}"]`);
      if (card instanceof HTMLElement) card.focus();
    };
  }, []);

  // Focus starts on Close, and comes back to it after a navigation inside the window that left it on nothing (a link that went away).
  useEffect(() => {
    if (!dialog.current?.contains(document.activeElement)) close.current?.focus();
  }, [pathname, search]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented) leave();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  return (
    <div
      onClick={(event) => event.target === event.currentTarget && leave()}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain animate-fade-in bg-black/60 p-s6 max-[760px]:p-0"
    >
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="animate-rise-in relative flex max-h-full w-[1040px] max-w-full flex-col overflow-hidden rounded-band border border-ink bg-paper max-[760px]:h-dvh max-[760px]:max-h-none max-[760px]:rounded-none max-[760px]:border-0"
      >
        <div inert={locked} className="flex flex-none items-center justify-between gap-s4 border-b border-line bg-paper py-s2 pr-s3 pl-s6 max-[760px]:pl-s5">
          <p className="field-label m-0">{label}</p>
          <button
            ref={close}
            type="button"
            aria-label="Close"
            onClick={leave}
            className="inline-flex size-11 cursor-pointer items-center justify-center rounded-control border border-ink bg-transparent p-0 text-ink color-fade hover:border-accent-on-ink hover:text-accent-on-ink"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
              <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" />
            </svg>
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-auto p-s6 max-[760px]:p-s5">{children}</div>
      </div>
    </div>
  );
}
