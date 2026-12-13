"use client";

import Link from "next/link";
import { FORMAT_LABEL, STATUS_LABEL, countBooks, filterBooks, summary, type Filters, type LibraryBook } from "../filters";
import { BookCard, ReadingCard } from "./BookCard";
import { FilterGroup } from "./FilterGroup";
import { Masonry } from "./Masonry";
import { StatusIcon } from "./StatusIcon";
import { useFilters } from "./use-filters";

const FIRST_ROW = 6; // eager images for roughly the first row at desktop widths
const PRIMARY = "inline-flex min-h-11 items-center gap-s2 rounded-pill bg-ink px-s5 text-meta font-semibold leading-none text-paper hover:bg-ink-hover";
const SEC_HEAD = "mb-s5 flex items-baseline gap-s3";

const Count = ({ n }: { n: number }) => <span className="tabular-nums text-muted">{n}</span>;

export function Library({ books }: { books: LibraryBook[] }) {
  const [filters, update] = useFilters();

  if (books.length === 0) {
    return (
      <main className="px-s8 pt-s7 pb-[120px] max-[760px]:px-s5 max-[760px]:pt-s6 max-[760px]:pb-20">
        <h1 className="mb-s5 font-serif text-title max-[760px]:text-title-sm">Your library</h1>
        <div className="py-s8 text-center">
          <p className="mb-s4 font-serif text-empty">Your library is empty</p>
          <Link href="/library/new" className={PRIMARY}>
            <span aria-hidden="true">+</span> Add book
          </Link>
        </div>
      </main>
    );
  }

  const shown = filterBooks(books, filters);
  const reading = shown.filter((b) => b.status === "reading");
  const rest = shown.filter((b) => b.status !== "reading");
  const counts = countBooks(books, filters);
  const clear = () => {
    update({ status: "all", format: "all", q: "" });
    document.getElementById("status-all")?.focus();
  };

  return (
    <main className="px-s8 pt-s7 pb-[120px] max-[760px]:px-s5 max-[760px]:pt-s6 max-[760px]:pb-20">
      <h1 className="mb-s5 font-serif text-title max-[760px]:text-title-sm">Your library</h1>
      <div className="mb-s7 flex flex-wrap items-center gap-x-s6 gap-y-s3 border-y border-line py-s3 max-[760px]:mb-s6 max-[760px]:flex-col max-[760px]:flex-nowrap max-[760px]:items-stretch max-[760px]:gap-s2">
        <FilterGroup<Filters["status"]>
          name="status"
          label="Reading status"
          caption="Status"
          value={filters.status}
          onChange={(status) => update({ status })}
          options={[
            { value: "all", label: "All", count: counts.status.all },
            ...(["pending", "reading", "finished"] as const).map((s) => ({
              value: s,
              label: STATUS_LABEL[s],
              count: counts.status[s],
              icon: <StatusIcon status={s} />,
            })),
          ]}
        />
        <FilterGroup<Filters["format"]>
          name="format"
          label="Format"
          caption="Format"
          value={filters.format}
          onChange={(format) => update({ format })}
          options={[
            { value: "all", label: "All" },
            ...(["physical", "digital"] as const).map((f) => ({ value: f, label: FORMAT_LABEL[f], count: counts.format[f] })),
          ]}
        />
        <div className="ml-auto flex items-center gap-s4 text-meta text-muted max-[760px]:ml-0 max-[760px]:pt-s2">
          <p aria-live="polite">{summary(shown.length, books.length)}</p>
          <span aria-hidden="true" className="h-4 w-px bg-line" />
          <p>Sorted by date added</p>
        </div>
      </div>

      {reading.length > 0 && (
        <section aria-labelledby="now-h" className="mb-s8 rounded-band bg-band px-s6 pt-s6 pb-s5 max-[760px]:-mx-s5 max-[760px]:mb-s7 max-[760px]:rounded-none max-[760px]:px-s5 max-[760px]:pt-s5 max-[760px]:pb-s4">
          <div className={SEC_HEAD}>
            <h2 id="now-h" className="font-serif text-section max-[760px]:text-section-sm">
              Reading · <Count n={reading.length} />
            </h2>
            <p className="text-meta text-muted">In your hands right now</p>
          </div>
          <ul className="-mx-s2 flex snap-x snap-proximity gap-s7 overflow-x-auto px-s2 pt-s2 pb-s4 max-[760px]:-mx-s5 max-[760px]:scroll-pl-s5 max-[760px]:gap-s5 max-[760px]:px-s5">
            {reading.map((b) => (
              <li key={b.id} className="flex-none">
                <ReadingCard book={b} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {rest.length > 0 && (
        <section aria-labelledby="lib-h">
          <div className={SEC_HEAD}>
            <h2 id="lib-h" className="font-serif text-section max-[760px]:text-section-sm">
              Library · <Count n={rest.length} />
            </h2>
            <p className="text-meta text-muted">Newest first</p>
          </div>
          <Masonry items={rest} renderItem={(b, i) => <BookCard book={b} eager={i < FIRST_ROW} />} />
        </section>
      )}

      {shown.length === 0 && (
        <div className="py-s8 text-center">
          <p className="mb-s4 font-serif text-empty">No books match these filters.</p>
          <button
            type="button"
            onClick={clear}
            className="inline-flex min-h-11 cursor-pointer items-center rounded-pill border border-ink px-s5 text-meta font-semibold leading-none"
          >
            Clear filters
          </button>
        </div>
      )}
    </main>
  );
}
