"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef } from "react";
import { removeBook } from "./detail-actions";
import type { getBook } from "../queries";
import { COVER } from "./detail-classes";

type Book = NonNullable<Awaited<ReturnType<typeof getBook>>>;

/**
 * The delete confirmation, layered over the window or page (not a second full-screen scrim). A form posting `deleteBook`, which redirects to /library;
 * "Cancel" is a link back to the detail, and Esc does the same with JavaScript. Without JavaScript the layer is what `?delete=1` renders.
 */
export function DeleteConfirm({ book, cancelHref, modal }: { book: Book; cancelHref: string; modal: boolean }) {
  const [state, formAction, pending] = useActionState(removeBook, {});
  const router = useRouter();
  const cancel = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    cancel.current?.focus();
    // Capture phase, so it runs before the window's own Esc (which would close everything): Esc only dismisses the confirmation.
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      router.push(cancelHref);
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [router, cancelHref]);
  return (
    <div className={`animate-fade-in absolute inset-0 z-10 flex justify-center bg-surface/85 p-s5 ${modal ? "items-center" : "items-start pt-[18vh]"}`}>
      <form
        action={formAction}
        role="alertdialog"
        aria-label="Delete book"
        aria-labelledby="delete-title"
        aria-describedby="delete-text"
        className="animate-rise-in grid w-[560px] max-w-full grid-cols-[88px_1fr] gap-s5 rounded-control border border-l-4 border-ink border-l-accent-on-ink bg-surface p-s6 max-[760px]:grid-cols-[72px_1fr] max-[760px]:p-s5"
      >
        <input type="hidden" name="bookId" value={book.id} />
        <span className={COVER}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={book.coverUrl} width={book.coverWidth} height={book.coverHeight} alt="" className="block h-auto w-full" />
        </span>
        <div className="min-w-0">
          <h2 id="delete-title" className="mb-s2 font-serif text-section max-[760px]:text-section-sm">
            Delete {book.title}?
          </h2>
          <p id="delete-text">This removes the book and its cover. This can&apos;t be undone.</p>
          {state.error && (
            <p role="alert" className="alert mt-s3">
              <span>{state.error}</span>
            </p>
          )}
        </div>
        <div className="col-span-full flex justify-end gap-s3 border-t border-line pt-s5 max-[760px]:flex-col-reverse">
          <Link ref={cancel} href={cancelHref} prefetch={false} className="btn-ghost">
            Cancel
          </Link>
          <button type="submit" disabled={pending} className="btn-primary disabled:cursor-default disabled:opacity-60">
            {pending ? "Deleting…" : "Delete"}
          </button>
        </div>
      </form>
    </div>
  );
}
