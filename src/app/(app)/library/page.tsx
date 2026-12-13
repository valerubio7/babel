import { requireSession } from "@/lib/auth";
import { signOut } from "./actions";

export const instant = false;

export default async function LibraryPage() {
  // Layouts don't re-render on client navigation, so the page checks the session itself.
  const { user } = await requireSession();
  return (
    <main className="px-s8 py-s7">
      <h1 className="mb-s5 font-serif text-title">Your library</h1>
      <p className="mb-s5 text-muted">
        {user.name} · {user.email}
      </p>
      <form action={signOut}>
        <button
          type="submit"
          className="min-h-11 cursor-pointer rounded-pill border border-ink px-s5 text-meta font-semibold"
        >
          Sign out
        </button>
      </form>
    </main>
  );
}
