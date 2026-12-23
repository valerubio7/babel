import Link from "next/link";
import type { EditionCandidate } from "@/lib/openlibrary";

/** Spine gradient and edge shadow, as on library covers. */
export const PREVIEW =
  "relative block aspect-[2/3] w-full overflow-hidden rounded-cover bg-band " +
  "after:absolute after:inset-0 after:rounded-cover after:shadow-cover-edge after:content-[''] " +
  "after:bg-[linear-gradient(90deg,rgba(0,0,0,.22),rgba(0,0,0,0)_3.5%,rgba(255,255,255,.07)_4.5%,rgba(255,255,255,0)_7.5%)]";

export const editionLabel = (c: EditionCandidate) => `${c.title}${c.authors.length ? `, by ${c.authors.join(", ")}` : ""}`;

/** One compact row of the results list. A plain link to `href` (where picking this edition leads), so choosing works without JavaScript. */
export function EditionCard({ candidate, href }: { candidate: EditionCandidate; href: string }) {
  return (
    <Link
      href={href}
      prefetch={false}
      scroll={false}
      aria-label={editionLabel(candidate)}
      className="group color-fade grid grid-cols-[72px_1fr_auto] items-center gap-s5 border-t border-line py-s4 focus-visible:outline-offset-[-2px] max-[480px]:grid-cols-[56px_1fr] max-[480px]:gap-s4"
    >
      <span className={PREVIEW}>
        {/* Plain img: a remote preview used only by the picker. Decorative: the row carries the name. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={candidate.coverPreviewUrl} width={72} height={108} alt="" loading="lazy" decoding="async" className="block h-full w-full object-cover" />
      </span>
      <span className="block min-w-0">
        <span className="block font-serif text-caption-title group-hover:underline group-hover:underline-offset-4">{candidate.title}</span>
        {candidate.authors.length > 0 && <span className="mt-0.5 block font-sans text-caption text-muted">{candidate.authors.join(", ")}</span>}
      </span>
      <span aria-hidden="true" className="inline-flex min-h-11 items-center rounded-control border border-ink px-s4 font-sans text-meta font-semibold uppercase tracking-[0.14em] color-fade group-hover:border-accent-on-ink group-hover:text-accent-on-ink max-[480px]:hidden">
        Choose
      </span>
    </Link>
  );
}
