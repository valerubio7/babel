import type { ReactNode } from "react";

// `data-rail` on the shell (class group/shell) = desktop sidebar folded to the icon rail. Class names are literal so Tailwind sees them.
export type Option<V extends string> = { value: V; label: string; count: number; icon: ReactNode };

/**
 * Desktop rail: text fades out (opacity keeps it in the accessibility tree) and the aside's overflow clips it. The icon keeps its place:
 * at rest it sits in the middle of the 72px rail, so nothing is centred or re-padded for the rail.
 */
export const FOLD = "whitespace-nowrap transition-opacity duration-(--duration-enter) ease-out min-[760px]:group-data-[rail]/shell:opacity-0";

/** One sidebar entry: icon, label, count. In the rail the label stays for screen readers and the title is the tooltip. */
export function NavButton({ id, label, count, icon, pressed, onClick }: { id: string; label: string; count: number; icon: ReactNode; pressed: boolean; onClick: () => void }) {
  return (
    <li className="max-[760px]:flex-none">
      <button
        id={id}
        type="button"
        aria-pressed={pressed}
        title={`${label} · ${count}`}
        onClick={onClick}
        className="flex min-h-11 w-full cursor-pointer items-center gap-s3 rounded-control px-s3 font-sans text-meta text-muted color-fade hover:bg-band hover:text-ink aria-pressed:bg-band aria-pressed:text-ink max-[760px]:rounded-pill max-[760px]:px-s4 max-[760px]:whitespace-nowrap"
      >
        <span aria-hidden="true" className="flex flex-none">
          {icon}
        </span>
        <span className={FOLD}>{label}</span>
        <span className={`ml-auto text-label tabular-nums opacity-80 max-[760px]:ml-0 ${FOLD}`}>{count}</span>
      </button>
    </li>
  );
}

/** A captioned group of toggle buttons. Clicking the pressed one returns it to "all". */
export function FilterGroup<V extends string>({
  name,
  caption,
  options,
  value,
  onChange,
}: {
  name: string;
  caption: string;
  options: Option<V>[];
  value: V | "all";
  onChange: (value: V | "all") => void;
}) {
  const head = `${name}-caption`;
  return (
    <div className="max-[760px]:flex-none">
      {/* Folded rail: the caption text fades out and only the rule is left. */}
      <p
        id={head}
        className="mt-s4 border-t border-line px-s3 pt-s5 pb-s2 font-sans text-label font-semibold uppercase tracking-[.16em] text-muted max-[760px]:hidden"
      >
        <span className={FOLD}>{caption}</span>
      </p>
      <ul aria-labelledby={head} className="flex flex-col gap-0.5 max-[760px]:flex-row max-[760px]:gap-s2">
        {options.map((o) => (
          <NavButton key={o.value} id={`${name}-${o.value}`} label={o.label} count={o.count} icon={o.icon} pressed={o.value === value} onClick={() => onChange(o.value === value ? "all" : o.value)} />
        ))}
      </ul>
    </div>
  );
}
