import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { listBooks } from "@/features/books/queries";
import { Library } from "@/features/books/components/Library";
import { SearchField } from "@/features/books/components/SearchField";
import { signOut } from "./actions";

export const instant = false;

export default async function LibraryPage() {
  // Layouts don't re-render on client navigation, so the page checks the session itself.
  const session = await requireSession();
  const books = await listBooks(session.user.id);
  return (
    <>
      <header className="grid grid-cols-[auto_1fr_auto] items-center gap-s6 border-b border-line px-s8 py-s5 max-[760px]:grid-cols-[1fr_auto] max-[760px]:gap-s3 max-[760px]:px-s5 max-[760px]:py-s4">
        <Link href="/library" className="font-serif text-wordmark italic">
          Babel
        </Link>
        <div className="max-[760px]:col-span-full max-[760px]:row-start-2">
          <SearchField />
        </div>
        <div className="flex items-center gap-s3">
          <Link
            href="/library/new"
            className="inline-flex min-h-11 items-center gap-s2 rounded-pill bg-ink px-s5 text-meta font-semibold leading-none text-paper hover:bg-ink-hover"
          >
            <span aria-hidden="true">+</span> Add book
          </Link>
          <form action={signOut}>
            <button type="submit" className="min-h-11 cursor-pointer rounded-pill px-s3 text-meta text-muted hover:text-ink">
              Sign out
            </button>
          </form>
        </div>
      </header>
      <Library books={books} />
    </>
  );
}
