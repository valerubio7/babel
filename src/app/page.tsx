import Link from "next/link";
import { Suspense } from "react";
import { Lockup } from "@/components/brand/Lockup";
import { getSession } from "@/lib/auth";

async function AuthLinks() {
  const session = await getSession();
  return (
    <nav className="flex gap-s3">
      {session ? (
        <Link href="/library" className="btn-primary">
          Go to your library
        </Link>
      ) : (
        <>
          <Link href="/sign-in" className="btn-ghost">
            Sign in
          </Link>
          <Link href="/sign-up" className="btn-primary">
            Create account
          </Link>
        </>
      )}
    </nav>
  );
}

export default function Home() {
  return (
    <main className="px-s4 py-s7 min-[760px]:px-s8">
      <h1 className="mb-s5">
        <Lockup width={380} className="max-w-full" />
      </h1>
      <p className="mb-s5 text-muted">
        A personal log of the books you own and read.
      </p>
      <Suspense>
        <AuthLinks />
      </Suspense>
    </main>
  );
}
