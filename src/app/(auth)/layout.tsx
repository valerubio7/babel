import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";

export const instant = false; // per-request session read, as in (app)/layout.tsx

export default async function AuthLayout({ children }: LayoutProps<"/">) {
  if (await getSession()) redirect("/library");
  return <main className="min-h-dvh w-full">{children}</main>;
}
