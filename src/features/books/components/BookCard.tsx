import Link from "next/link";
import { authorLine, bookLabel, type LibraryBook } from "../filters";
import { StatusIcon } from "./StatusIcon";

/** Spine gradient from design/system.md; the edge shadow sits on top so it shows over the image. */
const COVER =
  "relative block overflow-hidden rounded-cover bg-band transition-[transform,box-shadow] duration-(--duration-hover) ease-hover motion-reduce:transition-none " +
  "group-hover:-translate-y-1 group-hover:shadow-cover-hover group-focus-visible:-translate-y-1 " +
  "after:absolute after:inset-0 after:rounded-cover after:shadow-cover-edge after:content-[''] " +
  "after:bg-[linear-gradient(90deg,rgba(0,0,0,.22),rgba(0,0,0,0)_3.5%,rgba(255,255,255,.07)_4.5%,rgba(255,255,255,0)_7.5%)]";

function Cover({ book, eager }: { book: LibraryBook; eager: boolean }) {
  return (
    <span className={COVER}>
      {/* Plain img: covers are already optimized WebP served by our own route. Decorative: the link carries the name. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={book.coverUrl}
        width={book.coverWidth}
        height={book.coverHeight}
        alt=""
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        className="block h-auto w-full"
      />
    </span>
  );
}

/** Grid card: cover plus a light caption. */
export function BookCard({ book, eager }: { book: LibraryBook; eager: boolean }) {
  return (
    <Link href={`/library/${book.id}`} prefetch={false} aria-label={bookLabel(book)} className="group block focus-visible:outline-offset-8">
      <Cover book={book} eager={eager} />
      <span className="block pt-s3">
        <span className="line-clamp-2 block font-serif text-caption-title color-fade group-hover:text-accent-on-ink group-focus-visible:text-accent-on-ink">{book.title}</span>
        <span className="mt-0.5 flex min-w-0 items-center gap-1.5 font-sans text-caption text-muted">
          <StatusIcon status={book.status} size={12} />
          <span className="min-w-0 truncate">{authorLine(book.authors)}</span>
          {book.format === "digital" && (
            <span className="flex-none rounded-pill border border-line px-1.5 py-[3px] text-tag leading-none tracking-[.04em]">Digital</span>
          )}
        </span>
      </span>
    </Link>
  );
}
