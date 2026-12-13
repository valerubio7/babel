import Link from "next/link";
import { signIn } from "../actions";
import { AuthForm } from "../auth-form";

export default function SignInPage() {
  return (
    <>
      <AuthForm action={signIn} title="Sign in" submitLabel="Sign in" />
      <p className="mt-s5 text-body text-muted">
        New here?{" "}
        <Link href="/sign-up" className="text-ink underline">
          Create an account
        </Link>
      </p>
    </>
  );
}
