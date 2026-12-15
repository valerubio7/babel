import { afterEach, expect, test } from "bun:test";
import { fetchCover, OpenLibraryError, QueryError, searchEditions } from "../src/lib/openlibrary";

// Never the real Open Library: fetch is replaced by a stub that records every request.
const realFetch = globalThis.fetch;
type Call = { url: string; init?: RequestInit };
let calls: Call[] = [];
function stub(handler: (url: URL, init?: RequestInit) => Response | Promise<Response>) {
  calls = [];
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    return handler(new URL(url), init);
  }) as typeof fetch;
}
afterEach(() => {
  globalThis.fetch = realFetch;
});

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const redirect = (to: string) => new Response(null, { status: 302, headers: { location: to } });

test("search by title uses q, only the needed fields and a small limit", async () => {
  stub(() => json({ docs: [] }));
  await searchEditions("  Rayuela  ");
  const url = new URL(calls[0].url);
  expect(url.origin + url.pathname).toBe("https://openlibrary.org/search.json");
  expect(url.searchParams.get("q")).toBe("Rayuela");
  expect(url.searchParams.get("isbn")).toBeNull();
  expect(url.searchParams.get("fields")).toBe("title,author_name,cover_i");
  expect(url.searchParams.get("limit")).toBe("20");
  expect(calls[0].init?.signal).toBeInstanceOf(AbortSignal);
});

test("search detects ISBN-10 and ISBN-13 with hyphens or spaces and sends isbn instead of q", async () => {
  stub(() => json({ docs: [] }));
  for (const [typed, sent] of [
    ["978-0-14-243724-7", "9780142437247"],
    ["978 0 14 243724 7", "9780142437247"],
    ["0-8044-2957-X", "080442957X"],
    ["0804429571", "0804429571"],
  ]) {
    await searchEditions(typed);
    const url = new URL(calls.at(-1)!.url);
    expect(url.searchParams.get("isbn")).toBe(sent);
    expect(url.searchParams.get("q")).toBeNull();
  }
  // Not an ISBN: 11 digits, or digits inside a title.
  for (const typed of ["12345678901", "1984", "Fahrenheit 451"]) {
    await searchEditions(typed);
    const url = new URL(calls.at(-1)!.url);
    expect(url.searchParams.get("q")).toBe(typed);
    expect(url.searchParams.get("isbn")).toBeNull();
  }
});

test("search rejects empty and over-long queries without calling Open Library", async () => {
  stub(() => json({ docs: [] }));
  for (const q of ["", "   ", "x".repeat(201)]) await expect(searchEditions(q)).rejects.toBeInstanceOf(QueryError);
  expect(calls).toHaveLength(0);
  await searchEditions("x".repeat(200));
  expect(calls).toHaveLength(1);
});

test("search normalizes, drops results without a cover, dedupes by coverId and builds the preview URL", async () => {
  stub(() =>
    json({
      docs: [
        { title: "Rayuela", author_name: ["Julio Cortázar"], cover_i: 1047466 },
        { title: "Rayuela (again)", author_name: ["Someone"], cover_i: 1047466 },
        { title: "No cover", author_name: ["X"] },
        { title: "Anonymous", cover_i: 7 },
        { title: "", cover_i: 8 },
        { title: "Bad cover", cover_i: "9" },
        { title: "Negative", cover_i: -3 },
        { title: "Many", author_name: ["A", 5, "B"], cover_i: 10 },
      ],
    }),
  );
  expect(await searchEditions("rayuela")).toEqual([
    { coverId: 1047466, title: "Rayuela", authors: ["Julio Cortázar"], coverPreviewUrl: "https://covers.openlibrary.org/b/id/1047466-M.jpg" },
    { coverId: 7, title: "Anonymous", authors: [], coverPreviewUrl: "https://covers.openlibrary.org/b/id/7-M.jpg" },
    { coverId: 10, title: "Many", authors: ["A", "B"], coverPreviewUrl: "https://covers.openlibrary.org/b/id/10-M.jpg" },
  ]);
});

test("search turns non-2xx, malformed JSON, wrong shape, network errors and timeouts into OpenLibraryError", async () => {
  const cases: (() => Response | Promise<Response>)[] = [
    () => json({}, 500),
    () => new Response("<html>nope</html>", { status: 200 }),
    () => json({ docs: "x" }),
    () => json(null),
    () => Promise.reject(new TypeError("fetch failed")),
    () => Promise.reject(new DOMException("timed out", "TimeoutError")),
  ];
  for (const handler of cases) {
    stub(handler);
    await expect(searchEditions("rayuela")).rejects.toBeInstanceOf(OpenLibraryError);
  }
});

const bytesOf = (n: number) => new Uint8Array(n).fill(1);

test("fetchCover requests only the fixed URL built from the id, with a timeout and manual redirects", async () => {
  stub(() => new Response(bytesOf(10)));
  const out = await fetchCover(1047466);
  expect(out).toEqual(bytesOf(10));
  expect(calls).toHaveLength(1);
  expect(calls[0].url).toBe("https://covers.openlibrary.org/b/id/1047466-L.jpg?default=false");
  expect(calls[0].init?.redirect).toBe("manual");
  expect(calls[0].init?.signal).toBeInstanceOf(AbortSignal);
});

test("fetchCover rejects ids that are not positive safe integers without fetching", async () => {
  stub(() => new Response(bytesOf(1)));
  for (const id of [0, -1, 1.5, NaN, Infinity, 2 ** 53, "12" as unknown as number, "../etc" as unknown as number]) {
    await expect(fetchCover(id)).rejects.toBeInstanceOf(OpenLibraryError);
  }
  expect(calls).toHaveLength(0);
});

test("fetchCover follows the real redirect chain (covers -> archive.org -> ia host) and nothing else", async () => {
  const chain: Record<string, string> = {
    "covers.openlibrary.org": "https://archive.org/download/l_covers_0008/l_covers_0008_23.zip/0008231856-L.jpg",
    "archive.org": "https://ia902809.us.archive.org/view_archive.php?archive=/18/items/x.zip&file=0008231856-L.jpg",
  };
  stub((url) => (chain[url.hostname] ? redirect(chain[url.hostname]) : new Response(bytesOf(5))));
  expect(await fetchCover(8231856)).toEqual(bytesOf(5));
  expect(calls.map((c) => new URL(c.url).hostname)).toEqual(["covers.openlibrary.org", "archive.org", "ia902809.us.archive.org"]);
  expect(calls.every((c) => c.init?.redirect === "manual")).toBe(true);
});

test("fetchCover refuses redirects to other hosts, other schemes, userinfo, ports and endless chains", async () => {
  for (const target of [
    "https://evil.example/x.jpg",
    "http://127.0.0.1/admin",
    "http://169.254.169.254/latest/meta-data",
    "https://archive.org.evil.example/x",
    "https://evilarchive.org/x",
    "https://ia1.us.archive.org.evil.example/x",
    "https://sub.ia1.us.archive.org/x",
    "http://archive.org/x", // not https
    "https://user:pw@archive.org/x",
    "https://archive.org:8443/x",
    "file:///etc/passwd",
  ]) {
    stub((url) => (url.hostname === "covers.openlibrary.org" ? redirect(target) : new Response(bytesOf(5))));
    await expect(fetchCover(1)).rejects.toBeInstanceOf(OpenLibraryError);
    expect(calls).toHaveLength(1); // the forbidden host was never contacted
  }
  stub(() => redirect("https://archive.org/loop"));
  await expect(fetchCover(1)).rejects.toBeInstanceOf(OpenLibraryError);
  expect(calls.length).toBeLessThanOrEqual(5);
  stub(() => new Response(null, { status: 302 })); // no Location
  await expect(fetchCover(1)).rejects.toBeInstanceOf(OpenLibraryError);
});

test("fetchCover turns 404 (no cover), other statuses, network errors and timeouts into OpenLibraryError", async () => {
  for (const handler of [
    () => new Response(null, { status: 404 }),
    () => new Response(null, { status: 503 }),
    () => Promise.reject(new TypeError("fetch failed")),
    () => Promise.reject(new DOMException("timed out", "TimeoutError")),
  ]) {
    stub(handler);
    await expect(fetchCover(1)).rejects.toBeInstanceOf(OpenLibraryError);
  }
});

test("fetchCover enforces 5 MB while streaming, even when Content-Length lies or is absent", async () => {
  const MAX = 5 * 1024 * 1024;
  let pulled = 0;
  stub(
    () =>
      new Response(
        new ReadableStream({
          pull(controller) {
            pulled += 1024 * 1024;
            controller.enqueue(new Uint8Array(1024 * 1024)); // endless body
          },
        }),
        { headers: { "content-length": "100" } },
      ),
  );
  await expect(fetchCover(1)).rejects.toBeInstanceOf(OpenLibraryError);
  expect(pulled).toBeLessThanOrEqual(MAX + 2 * 1024 * 1024); // stopped reading soon after the limit
  stub(() => new Response(bytesOf(MAX)));
  expect((await fetchCover(1)).byteLength).toBe(MAX); // exactly 5 MB is allowed
  stub(() => new Response(bytesOf(MAX + 1)));
  await expect(fetchCover(1)).rejects.toBeInstanceOf(OpenLibraryError);
  stub(() => new Response(bytesOf(10), { headers: { "content-length": String(MAX + 1) } }));
  await expect(fetchCover(1)).rejects.toBeInstanceOf(OpenLibraryError); // honest oversize header: fail early
});

// --- hardening ---

const UA = "Babel/1.0 (+http://localhost:3000)";
const uaOf = (c: Call) => (c.init?.headers as Record<string, string>)["user-agent"];

test("search and cover requests carry Babel/1.0 (+<origin of BETTER_AUTH_URL>) as User-Agent, never anything personal", async () => {
  const saved = process.env.BETTER_AUTH_URL; // later test files spawn the app with this environment
  process.env.BETTER_AUTH_URL = "http://localhost:3000/some/path";
  try {
    stub((url) => (url.pathname === "/search.json" ? json({ docs: [] }) : new Response(new Uint8Array(3))));
    await searchEditions("Rayuela");
    await fetchCover(1001);
  } finally {
    if (saved === undefined) delete process.env.BETTER_AUTH_URL;
    else process.env.BETTER_AUTH_URL = saved;
  }
  expect(calls.map(uaOf)).toEqual([UA, UA]);
});

test("every redirect response body is cancelled before the next hop is requested", async () => {
  const cancelled: number[] = [];
  const hop = (to: string, id: number) =>
    new Response(new ReadableStream({ cancel: () => void cancelled.push(id) }), { status: 302, headers: { location: to } });
  const seenCancelled: number[] = [];
  stub((url) => {
    seenCancelled.push(cancelled.length); // how many bodies were released when this hop was requested
    if (url.hostname === "covers.openlibrary.org") return hop("https://archive.org/download/x", 1);
    if (url.hostname === "archive.org") return hop("https://ia801400.us.archive.org/view", 2);
    return new Response(new Uint8Array(3));
  });
  await fetchCover(1001);
  expect(seenCancelled).toEqual([0, 1, 2]);
  expect(cancelled).toEqual([1, 2]);
});

test("a failed cover download says why (status, timeout, size, refused redirect) and the allow-listed host, never the URL", async () => {
  const reason = async () => (await fetchCover(1001).catch((e: Error) => e)) as Error;
  stub(() => new Response("no", { status: 404 }));
  expect((await reason()).message).toBe("Could not download the cover (status 404 at covers.openlibrary.org)");
  stub(() => redirect("https://evil.example/x?token=secret"));
  const refused = await reason();
  expect(refused).toBeInstanceOf(OpenLibraryError);
  expect(refused.message).toBe("Could not download the cover (redirect not allowed at covers.openlibrary.org)");
  stub(() => new Response(new Uint8Array(5 * 1024 * 1024 + 1)));
  expect((await reason()).message).toBe("Could not download the cover (too large at covers.openlibrary.org)");
  stub(() => Promise.reject(new DOMException("timed out for https://covers.openlibrary.org/x?secret=1", "TimeoutError")));
  expect((await reason()).message).toBe("Could not download the cover (timeout at covers.openlibrary.org)");
  stub(() => Promise.reject(new TypeError("fetch failed https://covers.openlibrary.org/x?secret=1")));
  expect((await reason()).message).toBe("Could not download the cover (TypeError at covers.openlibrary.org)");
});

test("the body of an error response is cancelled before the failure is thrown (search and cover)", async () => {
  let cancelled = 0;
  const bad = () => new Response(new ReadableStream({ cancel: () => void cancelled++ }), { status: 500 });
  stub(bad);
  await expect(searchEditions("Rayuela")).rejects.toBeInstanceOf(OpenLibraryError);
  await expect(fetchCover(1001)).rejects.toBeInstanceOf(OpenLibraryError);
  expect(cancelled).toBe(2);
});
