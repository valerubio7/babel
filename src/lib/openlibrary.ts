// Open Library client. Knows nothing about our database. Nothing here ever fetches a URL that came from a client:
// the search URL is fixed and the cover URL is built from a validated integer id.

export type EditionCandidate = {
  coverId: number;
  title: string;
  authors: string[];
  coverPreviewUrl: string; // only for the picker; never stored
};

/** The query is empty or too long: the caller shows the message. */
export class QueryError extends Error {}
/** Open Library failed, answered something unexpected or timed out: the caller shows "unavailable". */
export class OpenLibraryError extends Error {}

const TIMEOUT_MS = 8_000;
const SEARCH_LIMIT = 20;
const MAX_QUERY = 200;
const MAX_COVER_BYTES = 5 * 1024 * 1024;
const MAX_REDIRECTS = 3;
const COVERS_HOST = "covers.openlibrary.org";
// Observed 2026-12: covers.openlibrary.org -> archive.org/download/... -> ia<digits>.us.archive.org/view_archive.php.
const REDIRECT_HOSTS = /^(?:covers\.openlibrary\.org|archive\.org|(?:ia|dn)\d+\.[a-z]{2}\.archive\.org)$/;
const ISBN = /^(?:\d{13}|\d{9}[\dX])$/;

export async function searchEditions(query: string): Promise<EditionCandidate[]> {
  const q = query.trim();
  if (!q || q.length > MAX_QUERY) throw new QueryError(`Enter between 1 and ${MAX_QUERY} characters.`);
  const compact = q.replace(/[\s-]/g, "").toUpperCase();
  const url = new URL("https://openlibrary.org/search.json");
  url.searchParams.set(ISBN.test(compact) ? "isbn" : "q", ISBN.test(compact) ? compact : q);
  url.searchParams.set("fields", "title,author_name,cover_i");
  url.searchParams.set("limit", String(SEARCH_LIMIT));

  let docs: unknown;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) throw new Error(`status ${res.status}`);
    docs = ((await res.json()) as { docs?: unknown } | null)?.docs;
  } catch {
    throw new OpenLibraryError("Open Library search failed");
  }
  if (!Array.isArray(docs)) throw new OpenLibraryError("Open Library search returned an unexpected shape");

  const seen = new Set<number>();
  const out: EditionCandidate[] = [];
  for (const doc of docs as Record<string, unknown>[]) {
    const coverId = doc?.cover_i;
    if (!isCoverId(coverId) || seen.has(coverId) || typeof doc.title !== "string" || !doc.title.trim()) continue;
    seen.add(coverId);
    const authors = Array.isArray(doc.author_name) ? doc.author_name.filter((a): a is string => typeof a === "string" && !!a.trim()) : [];
    out.push({ coverId, title: doc.title.trim(), authors, coverPreviewUrl: `https://${COVERS_HOST}/b/id/${coverId}-M.jpg` });
  }
  return out;
}

const isCoverId = (id: unknown): id is number => typeof id === "number" && Number.isSafeInteger(id) && id > 0;

/** Original bytes of an Open Library cover. Redirects are followed by hand, only inside the allow-list. */
export async function fetchCover(coverId: number): Promise<Uint8Array> {
  if (!isCoverId(coverId)) throw new OpenLibraryError("Invalid cover id");
  let url = new URL(`https://${COVERS_HOST}/b/id/${coverId}-L.jpg?default=false`); // default=false: 404 instead of a 1x1 placeholder
  const signal = AbortSignal.timeout(TIMEOUT_MS); // one deadline for the whole chain and the body
  try {
    for (let hops = 0; ; hops++) {
      const res = await fetch(url, { redirect: "manual", signal });
      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get("location");
        if (!location || hops >= MAX_REDIRECTS) throw new Error("bad redirect");
        url = new URL(location, url);
        const { protocol, username, password, port, hostname } = url;
        if (protocol !== "https:" || username || password || port || !REDIRECT_HOSTS.test(hostname)) throw new Error("redirect not allowed");
        continue;
      }
      if (!res.ok || !res.body) throw new Error(`status ${res.status}`);
      return await readLimited(res);
    }
  } catch {
    throw new OpenLibraryError("Could not download the cover");
  }
}

/** Reads the body, stopping as soon as it passes the limit: Content-Length is only a hint. */
async function readLimited(res: Response) {
  if (Number(res.headers.get("content-length")) > MAX_COVER_BYTES) {
    await res.body!.cancel();
    throw new Error("too large");
  }
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = res.body!.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_COVER_BYTES) {
      await reader.cancel();
      throw new Error("too large");
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}
