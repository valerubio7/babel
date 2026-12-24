import { NewBookLoader } from "../../new/NewBookLoader";

export const instant = false; // per-request session and search params

/** /library/new from inside the library: the add form as a floating window over it. A reload or direct link gets `../../new/page.tsx` instead. */
export default function NewBookWindow({ searchParams }: PageProps<"/library/new">) {
  return <NewBookLoader searchParams={searchParams} modal />;
}
