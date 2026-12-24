import { Suspense } from "react";
import { requireSession } from "@/lib/auth";
import { BACKGROUND_ID } from "@/features/books/components/BookModal";
import { Library } from "@/features/books/components/Library";
import { listBooks } from "@/features/books/queries";
import { SignOut } from "./SignOut";

/**
 * The one library, plus the `@modal` slot. The library lives here, not in the pages: `/library`, `/library/<id>` and `/library/new` are sibling pages,
 * and Next keeps the previously visited page hidden, so a library rendered by each would exist twice (duplicate ids, lookups hitting the hidden copy).
 * The layout persists across them: the floating window opens over this same mounted library, on a click and on a direct load alike (no full pages).
 * Its data is refreshed by the book actions (`revalidatePath("/library", "layout")`, see `detail-actions.ts`).
 */
export default function LibraryLayout({ children, modal }: LayoutProps<"/library">) {
  return (
    <>
      <div id={BACKGROUND_ID}>
        <Suspense fallback={null}>
          <LibraryData />
        </Suspense>
        {children}
      </div>
      {modal}
    </>
  );
}

async function LibraryData() {
  // The proxy already redirects a signed-out request; the pages check the session again on every navigation.
  const session = await requireSession();
  const books = await listBooks(session.user.id);
  return <Library books={books} signOut={<SignOut />} />;
}
