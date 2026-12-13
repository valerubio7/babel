import Link from "next/link";
import { signUp } from "../actions";
import { AuthForm } from "../auth-form";

export default function SignUpPage() {
  return (
    <>
      <AuthForm action={signUp} withName title="Create account" submitLabel="Create account" />
      <p className="mt-s5 text-body text-muted">
        Already have an account?{" "}
        <Link href="/sign-in" className="text-ink underline">
          Sign in
        </Link>
      </p>
    </>
  );
}
