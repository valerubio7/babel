import Link from "next/link";
import { Suspense } from "react";
import { getSession } from "@/lib/auth";

const link =
  "inline-flex min-h-11 items-center rounded-pill px-s5 text-meta font-semibold";

async function AuthLinks() {
  const session = await getSession();
  return (
    <nav className="flex gap-s3">
      {session ? (
        <Link
          href="/library"
          className={`${link} bg-ink text-paper hover:bg-ink-hover`}
        >
          Go to your library
        </Link>
      ) : (
        <>
          <Link href="/sign-in" className={`${link} border border-ink`}>
            Sign in
          </Link>
          <Link
            href="/sign-up"
            className={`${link} bg-ink text-paper hover:bg-ink-hover`}
          >
            Create account
          </Link>
        </>
      )}
    </nav>
  );
}

export default function Home() {
  return (
    <main className="px-s8 py-s7">
      <h1 className="mb-s5 font-serif text-title">Babel</h1>
      <p className="mb-s5 text-muted">
        A personal log of the books you own and read.
      </p>
      <Suspense>
        <AuthLinks />
      </Suspense>
    </main>
  );
}
