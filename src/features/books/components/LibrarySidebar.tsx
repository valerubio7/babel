import type { ReactNode } from "react";
import { Seal } from "@/components/brand/Seal";
import { FORMAT_LABEL, STATUS_LABEL, type countBooks, type Filters, type LibraryBook } from "../filters";
import { FilterGroup, FOLD, NavButton } from "./FilterGroup";
import { StatusIcon } from "./StatusIcon";

const ICON = { width: 15, height: 15, viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.5, "aria-hidden": true, focusable: false } as const;
const AllIcon = () => (
  <svg {...ICON}>
    <path d="M2.5 2.5v11M5.5 2.5v11M8.5 2.5l3.5 11" />
  </svg>
);
const FORMAT_ICON: Record<Filters["format"] & string, ReactNode> = {
  all: null,
  physical: (
    <svg {...ICON}>
      <path d="M3 2.5h8.5v11H3zM5.5 2.5v11" />
    </svg>
  ),
  digital: (
    <svg {...ICON}>
      <rect x="3.5" y="1.75" width="9" height="12.5" rx="1.5" />
      <path d="M7 12h2" />
    </svg>
  ),
};

/**
 * Library sections: the BABEL logo (the only fold toggle), and status and format as nav.
 * Folding is styled by the shell's `data-rail` (desktop) and `data-stack` (phones) attributes, so the default needs no JS.
 */
export function LibrarySidebar({
  books,
  filters,
  counts,
  expanded,
  onToggle,
  onChange,
}: {
  books: LibraryBook[];
  filters: Filters;
  counts: ReturnType<typeof countBooks>;
  expanded: boolean | null; // null = viewport unknown (before hydration)
  onToggle: () => void;
  onChange: (next: Partial<Filters>) => void;
}) {
  return (
    <aside
      aria-label="Library sections"
      className="flex min-h-0 flex-col border-r border-line bg-surface px-s4 pt-s5 pb-s4 min-[760px]:sticky min-[760px]:top-0 min-[760px]:h-screen min-[760px]:self-start min-[760px]:overflow-x-hidden min-[760px]:overflow-y-auto max-[760px]:border-r-0 max-[760px]:border-b max-[760px]:px-s4 max-[760px]:pt-s4 max-[760px]:pb-s2"
    >
      <button
        type="button"
        aria-expanded={expanded ?? undefined}
        aria-controls="side-nav"
        title={expanded === null ? "Show or hide sidebar" : expanded ? "Hide sidebar" : "Show sidebar"}
        onClick={onToggle}
        className="mb-s4 flex min-h-12 w-full cursor-pointer items-center gap-s3 rounded-control p-s2 text-left text-ink color-fade hover:bg-band min-[760px]:pl-[5px] max-[760px]:mb-s2 max-[760px]:min-h-11"
      >
        <span aria-hidden="true" className="flex">
          <Seal size={30} />
        </span>
        <span className={`font-serif text-[22px] leading-none font-medium tracking-[.32em] ${FOLD}`}>BABEL</span>
      </button>

      <nav id="side-nav" aria-label="Library filters" className="max-[760px]:animate-rise-in max-[760px]:overflow-x-auto max-[760px]:[scrollbar-width:none] max-[760px]:group-data-[stack]/shell:hidden">
        <div className="flex flex-col gap-0.5 max-[760px]:flex-row max-[760px]:gap-s2">
          <ul className="max-[760px]:flex-none">
            <NavButton
              id="status-all"
              label="All books"
              count={books.length}
              icon={<AllIcon />}
              pressed={filters.status === "all" && filters.format === "all"}
              onClick={() => onChange({ status: "all", format: "all" })}
            />
          </ul>
          <FilterGroup<Filters["status"] & string>
            name="status"
            caption="Status"
            value={filters.status}
            onChange={(status) => onChange({ status })}
            options={(["reading", "pending", "finished"] as const).map((s) => ({ value: s, label: STATUS_LABEL[s], count: counts.status[s], icon: <StatusIcon status={s} size={15} /> }))}
          />
          <FilterGroup<Filters["format"] & string>
            name="format"
            caption="Format"
            value={filters.format}
            onChange={(format) => onChange({ format })}
            options={(["physical", "digital"] as const).map((f) => ({ value: f, label: FORMAT_LABEL[f], count: counts.format[f], icon: FORMAT_ICON[f] }))}
          />
        </div>
      </nav>
    </aside>
  );
}
