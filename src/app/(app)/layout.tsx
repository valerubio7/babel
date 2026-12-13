import { requireSession } from "@/lib/auth";

// Per-request session read; opt out of instant-navigation validation (cacheComponents).
export const instant = false;

export default async function AppLayout({ children }: LayoutProps<"/">) {
  await requireSession();
  return children;
}
