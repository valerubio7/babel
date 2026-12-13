import Link from "next/link";
import type { EditionCandidate } from "@/lib/openlibrary";

/** Spine gradient and edge shadow, as on library covers. */
export const PREVIEW =
  "relative block aspect-[2/3] w-full overflow-hidden rounded-cover bg-band " +
  "after:absolute after:inset-0 after:rounded-cover after:shadow-cover-edge after:content-[''] " +
  "after:bg-[linear-gradient(90deg,rgba(0,0,0,.22),rgba(0,0,0,0)_3.5%,rgba(255,255,255,.07)_4.5%,rgba(255,255,255,0)_7.5%)]";

export const editionLabel = (c: EditionCandidate) => `${c.title}${c.authors.length ? `, by ${c.authors.join(", ")}` : ""}`;

export function CoverPreview({ candidate, eager }: { candidate: EditionCandidate; eager?: boolean }) {
  return (
    <span className={PREVIEW}>
      {/* Plain img: a remote preview used only by the picker. Decorative: the card carries the name. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={candidate.coverPreviewUrl} width={200} height={300} alt="" loading={eager ? "eager" : "lazy"} decoding="async" className="block h-full w-full object-cover" />
    </span>
  );
}

/** A plain link, so choosing an edition works without JavaScript. */
export function EditionCard({ candidate, q, selected }: { candidate: EditionCandidate; q: string; selected: boolean }) {
  return (
    <Link
      href={`/library/new?${new URLSearchParams({ q, pick: String(candidate.coverId) })}`}
      prefetch={false}
      scroll={false}
      aria-label={editionLabel(candidate)}
      aria-current={selected ? "true" : undefined}
      className="group block rounded-cover focus-visible:outline-offset-8"
    >
      <span
        className={`block transition-transform duration-(--duration-hover) ease-hover motion-reduce:transition-none group-hover:-translate-y-1 ${selected ? "outline-2 outline-offset-4 outline-ink" : ""}`}
      >
        <CoverPreview candidate={candidate} />
      </span>
      <span className="block pt-s3">
        <span className="line-clamp-2 block font-serif text-caption-title">{candidate.title}</span>
        {candidate.authors.length > 0 && <span className="mt-0.5 block truncate text-caption text-muted">{candidate.authors.join(", ")}</span>}
      </span>
    </Link>
  );
}
