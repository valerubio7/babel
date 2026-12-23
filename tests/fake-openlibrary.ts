// Preloaded into the test server process only (`bun --preload`, see startApp): answers Open Library requests
// from fixtures so no test touches the network. Production code has no seam; this file is never imported.
import { appendFileSync } from "node:fs";
import sharp from "sharp";

const realFetch = globalThis.fetch;
const DOCS: Record<string, { title: string; author_name?: string[]; cover_i: number }[]> = {
  rayuela: [
    { title: "Rayuela", author_name: ["Julio Cortázar"], cover_i: 1001 },
    { title: "Hopscotch", author_name: ["Julio Cortázar", "Gregory Rabassa"], cover_i: 1002 },
  ],
};
const png = await sharp({ create: { width: 300, height: 450, channels: 3, background: "#336699" } }).png().toBuffer();

globalThis.fetch = (async (input: Request | string | URL, init?: RequestInit) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  if (process.env.FAKE_OL_REQUESTS && /openlibrary\.org$/.test(url.hostname)) {
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    appendFileSync(process.env.FAKE_OL_REQUESTS, `${JSON.stringify({ url: String(url), ua: headers.get("user-agent") })}\n`); // every request with its User-Agent
  }
  if (url.hostname === "openlibrary.org" && url.pathname === "/search.json") {
    const q = (url.searchParams.get("q") ?? "").toLowerCase();
    if (q === "unavailable") return new Response("boom", { status: 500 });
    return Response.json({ docs: DOCS[q] ?? [] });
  }
  if (url.hostname === "covers.openlibrary.org") {
    if (url.pathname.startsWith("/b/id/1404-")) return new Response("missing", { status: 404 });
    if (process.env.FAKE_OL_LOG) appendFileSync(process.env.FAKE_OL_LOG, `${url}\n`); // lets a test prove a cover was (not) requested
    return new Response(png, { headers: { "content-type": "image/png" } });
  }
  return realFetch(input as string, init);
}) as typeof fetch;
