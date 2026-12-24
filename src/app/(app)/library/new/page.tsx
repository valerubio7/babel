import { NewBookLoader } from "./NewBookLoader";

export const instant = false; // per-request session and search params

/** The full page: a direct load, a reload or a shared link. From the library the same URL opens as a window (`../@modal/(.)new`). */
export default function NewBookPage({ searchParams }: PageProps<"/library/new">) {
  return <NewBookLoader searchParams={searchParams} modal={false} />;
}
