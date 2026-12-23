import { signOut } from "./actions";

/** Sign-out form shared by the library top bar and AppHeader. */
export function SignOut({ className }: { className?: string }) {
  return (
    <form action={signOut} className={className}>
      <button type="submit" className="min-h-11 cursor-pointer rounded-control px-s3 font-sans text-meta text-muted color-fade hover:text-accent-on-ink">
        Sign out
      </button>
    </form>
  );
}
