import type { CSSProperties } from "react";
import Link from "next/link";
import { authorLine, bookLabel, type LibraryBook } from "../filters";
import { StatusIcon } from "./StatusIcon";

/** The turn and lift transition (design/system.md "Cover card + caption"); the faces and poses live in globals.css (.book-*). */
const BOOK = "book-3d transition-transform duration-(--duration-hover) ease-hover motion-reduce:transition-none";

function Cover({ book, eager }: { book: LibraryBook; eager: boolean }) {
  return (
    <span className="book-stage">
      <span className="book-floor" />
      {/* The spine is the cover's own left edge, so no per-book color is stored. */}
      <span className={BOOK} style={{ "--cover": `url(${JSON.stringify(book.coverUrl)})` } as CSSProperties}>
        <span className="book-front">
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
        <span className="book-face book-spine" />
        <span className="book-face book-top" />
      </span>
    </span>
  );
}

/** Grid card: cover plus a light caption. */
export function BookCard({ book, eager }: { book: LibraryBook; eager: boolean }) {
  return (
    <Link href={`/library/${book.id}`} prefetch={false} aria-label={bookLabel(book)} className="group book-card block focus-visible:outline-offset-8">
      <Cover book={book} eager={eager} />
      {/* The turned book's lower corner dips about 5% of the card width below its slot: keep the caption clear of it. */}
      <span className="block pt-[max(var(--spacing-s3),calc(5.5cqw+6px))]">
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
