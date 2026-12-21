import { requireSession } from "@/lib/auth";
import { listBooks } from "@/features/books/queries";
import { Library } from "@/features/books/components/Library";
import { SignOut } from "./SignOut";

export const instant = false;

export default async function LibraryPage() {
  // Layouts don't re-render on client navigation, so the page checks the session itself.
  const session = await requireSession();
  const books = await listBooks(session.user.id);
  return <Library books={books} signOut={<SignOut />} />;
}
