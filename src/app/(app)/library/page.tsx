import { requireSession } from "@/lib/auth";

export const instant = false;

// The library itself is rendered once, by the layout. The page only checks the session, which a layout does not do again on client navigation.
export default async function LibraryPage() {
  await requireSession();
  return null;
}
