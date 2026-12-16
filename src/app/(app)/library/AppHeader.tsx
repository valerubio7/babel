import Link from "next/link";
import type { ReactNode } from "react";
import { Lockup } from "@/components/brand/Lockup";
import { signOut } from "./actions";

/** Header shared by the library screens: wordmark, optional middle slot (search), actions and Sign out. */
export function AppHeader({ search, addBook }: { search?: ReactNode; addBook?: boolean }) {
  return (
    <header className="grid grid-cols-[auto_1fr_auto] items-center gap-s6 border-b border-line px-s8 py-s5 max-[760px]:grid-cols-[1fr_auto] max-[760px]:gap-s3 max-[760px]:px-s5 max-[760px]:py-s4">
      <Link href="/library" className="block">
        <Lockup width={240} className="max-[760px]:h-auto max-[760px]:w-40" />
      </Link>
      <div className="max-[760px]:col-start-1 max-[760px]:row-start-2">{search}</div>
      <div className="flex items-center gap-s3 max-[760px]:contents">
        {addBook && (
          <Link href="/library/new" className="btn-primary max-[760px]:col-start-2 max-[760px]:row-start-2 max-[760px]:w-11 max-[760px]:px-0">
            <span aria-hidden="true">+</span> <span className="max-[760px]:sr-only">Add book</span>
          </Link>
        )}
        <form action={signOut} className="max-[760px]:col-start-2 max-[760px]:row-start-1">
          <button type="submit" className="min-h-11 cursor-pointer rounded-control px-s3 font-sans text-meta text-muted hover:text-accent">
            Sign out
          </button>
        </form>
      </div>
    </header>
  );
}
