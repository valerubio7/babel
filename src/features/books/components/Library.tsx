"use client";

import Link from "next/link";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { countBooks, filterBooks, summary, viewTitle, type LibraryBook } from "../filters";
import { ZOOM } from "../grid-layout";
import { BookCard } from "./BookCard";
import { LibrarySidebar } from "./LibrarySidebar";
import { CoverGrid } from "./CoverGrid";
import { SearchField } from "./SearchField";
import { useCoverZoom } from "./use-cover-zoom";
import { useFilters } from "./use-filters";

const FIRST_ROW = 6; // eager images for roughly the first row at desktop widths
// Phone = width < 760px, the complement of Tailwind's min-[760px] (>= 760px).
const PHONE = "(max-width: 759.98px)";
const ZOOM_BUTTON =
  "inline-flex size-11 cursor-pointer items-center justify-center rounded-control font-sans text-section leading-none text-muted color-fade hover:text-accent-on-ink disabled:cursor-default disabled:opacity-40 disabled:hover:text-muted";
const watchPhone = (cb: () => void) => {
  const mq = matchMedia(PHONE);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

/** Full-page shell: sidebar + main column. `signOut` is the server-action form from the page. */
export function Library({ books, signOut }: { books: LibraryBook[]; signOut: ReactNode }) {
  const [filters, update] = useFilters();
  const [zoom, setZoom] = useCoverZoom();
  // null = nobody clicked yet: CSS picks the default (open on desktop, folded on phones) so there is no flash.
  const [open, setOpen] = useState<boolean | null>(null);
  const phone = useSyncExternalStore(watchPhone, () => matchMedia(PHONE).matches, () => null);
  // null while the viewport is unknown (server render, hydration) and nobody has clicked.
  const expanded = open ?? (phone === null ? null : !phone);

  const shown = filterBooks(books, filters);
  const counts = countBooks(books, filters);
  const clear = () => {
    update({ status: "all", format: "all", q: "" });
    // On a folded phone sidebar "All books" is display:none (no offsetParent): focus the search instead.
    const all = document.getElementById("status-all");
    (all?.offsetParent ? all : document.getElementById("q"))?.focus();
  };

  return (
    <div
      data-rail={open === false ? "" : undefined}
      data-stack={open === true ? undefined : ""}
      className="group/shell grid min-h-screen grid-cols-[260px_minmax(0,1fr)] transition-[grid-template-columns] duration-(--duration-enter) ease-out motion-reduce:transition-none data-[rail]:min-[760px]:grid-cols-[72px_minmax(0,1fr)] max-[760px]:grid-cols-1"
    >
      <LibrarySidebar books={books} filters={filters} counts={counts} expanded={expanded} onToggle={() => setOpen(!(open ?? !phone))} onChange={update} />

      <main className="min-w-0">
        <div className="flex flex-wrap items-center gap-s4 border-b border-line px-s8 py-s4 max-[760px]:px-s4">
          <div className="min-w-0 flex-1 max-[760px]:order-last max-[760px]:basis-full">
            <SearchField />
          </div>
          <Link href="/library/new" className="btn-primary ml-auto">
            <span aria-hidden="true">+</span> Add book
          </Link>
          {signOut}
        </div>

        {books.length === 0 ? (
          <div className="px-s8 py-s8 text-center max-[760px]:px-s4">
            <h1 className="mb-s4 font-serif text-empty">Your library is empty</h1>
            <Link href="/library/new" className="btn-primary">
              <span aria-hidden="true">+</span> Add book
            </Link>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-baseline gap-x-s4 gap-y-s1 px-s8 pt-s6 pb-s5 max-[760px]:px-s4 max-[760px]:pt-s2 max-[760px]:pb-s4">
              <h1 className="font-serif text-title-sm max-[760px]:text-section">{viewTitle(filters)}</h1>
              <p aria-live="polite" className="font-sans text-meta tabular-nums text-muted">
                {summary(shown.length, books.length)}
              </p>
              <p className="ml-auto font-sans text-meta text-muted">Sorted by date added</p>
              <div role="group" aria-label="Cover size" className="flex items-center self-center rounded-control border border-line">
                <button type="button" aria-label="Smaller covers" disabled={zoom === 0} onClick={() => setZoom(zoom - 1)} className={ZOOM_BUTTON}>
                  <span aria-hidden="true">−</span>
                </button>
                <button type="button" aria-label="Larger covers" disabled={zoom === ZOOM.length - 1} onClick={() => setZoom(zoom + 1)} className={ZOOM_BUTTON}>
                  <span aria-hidden="true">+</span>
                </button>
              </div>
            </div>
            <div className="px-s8 pb-[120px] max-[760px]:px-s4 max-[760px]:pb-20">
              {shown.length > 0 ? (
                <CoverGrid items={shown} zoom={ZOOM[zoom]} renderItem={(b, i) => <BookCard book={b} eager={i < FIRST_ROW} />} />
              ) : (
                <div className="py-s8 text-center">
                  <p className="mb-s4 font-serif text-empty">No books match these filters.</p>
                  <button type="button" onClick={clear} className="btn-ghost">
                    Clear filters
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
