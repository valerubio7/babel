import { NewBookLoader } from "../../new/NewBookLoader";

export const instant = false; // per-request session and search params

/** /library/new as a document (direct load, reload, new tab): the add window over the library the children slot renders. From inside the library `../(.)new/page.tsx` answers instead. */
export default function NewBookWindow({ searchParams }: PageProps<"/library/new">) {
  return <NewBookLoader searchParams={searchParams} />;
}
