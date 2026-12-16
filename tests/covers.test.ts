import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resetDb, signUpUser, startApp, stopApp } from "./helpers";

// Needs a production build first: `bun run build` (with DATABASE_URL, BETTER_AUTH_SECRET, BETTER_AUTH_URL, COVERS_DIR set).
const PORT = 3199;
const BASE = `http://127.0.0.1:${PORT}`;
const NAME = "0f8fad5b-d9cb-469f-a165-70867728950e-0123456789abcdef.webp";
const bytes = Buffer.from("RIFF....WEBPfake-image-bytes");
let server: ReturnType<typeof Bun.spawn>;
let dir = "";
let ada: { cookie: string; id: string };
let bob: { cookie: string; id: string };

const get = (path: string, cookie?: string) => fetch(BASE + path, { redirect: "manual", headers: cookie ? { cookie } : {} });

beforeAll(async () => {
  await resetDb();
  dir = await mkdtemp(join(tmpdir(), "babel-covers-"));
  process.env.COVERS_DIR = dir;
  const { writeFile } = await import("../src/lib/storage");
  ada = await signUpUser("ada@example.com");
  bob = await signUpUser("bob@example.com");
  await writeFile([ada.id, NAME], bytes);
  await writeFile([bob.id, NAME], Buffer.from("bob-private"));
  server = await startApp(PORT, { COVERS_DIR: dir });
}, 60_000);

afterAll(async () => {
  await stopApp(server);
  await rm(dir, { recursive: true, force: true });
});

test("no session → 401, no redirect", async () => {
  for (const path of [`/covers/${ada.id}/${NAME}`, `/covers/${ada.id}/missing-0123456789abcdef.webp`]) {
    const res = await get(path);
    expect(res.status).toBe(401);
    expect(res.headers.get("location")).toBeNull();
    expect(await res.text()).not.toContain("fake-image-bytes");
  }
});

test("own file → 200 with the same bytes and exact headers", async () => {
  const res = await get(`/covers/${ada.id}/${NAME}`, ada.cookie);
  expect(res.status).toBe(200);
  expect(res.headers.get("content-type")).toBe("image/webp");
  expect(res.headers.get("cache-control")).toBe("private, max-age=31536000, immutable");
  expect(res.headers.get("x-content-type-options")).toBe("nosniff");
  expect(Buffer.from(await res.arrayBuffer())).toEqual(bytes);
});

test("another user's existing file → 404, same as a missing one", async () => {
  const other = await get(`/covers/${bob.id}/${NAME}`, ada.cookie);
  const missing = await get(`/covers/${bob.id}/missing-0123456789abcdef.webp`, ada.cookie);
  expect(other.status).toBe(404);
  expect(missing.status).toBe(404);
  const text = await other.text();
  expect(text).not.toContain("bob-private");
  expect(text).toBe(await missing.text());
});

test("non-existent own file → 404", async () => {
  expect((await get(`/covers/${ada.id}/missing-0123456789abcdef.webp`, ada.cookie)).status).toBe(404);
});

test("traversal and malformed paths never leak a file", async () => {
  const paths = [
    `/covers/${ada.id}/..%2f..%2fetc%2fpasswd`,
    `/covers/${ada.id}/%2e%2e%2f%2e%2e%2fetc%2fpasswd`,
    `/covers/${ada.id}/..%5c..%5cetc%5cpasswd`,
    `/covers/${ada.id}/../../etc/passwd`,
    `/covers/${ada.id}/%2e%2e/%2e%2e/etc/passwd`,
    `/covers/${ada.id}/%252e%252e%252fetc`,
    `/covers/${ada.id}/${NAME}%00`,
    `/covers/${ada.id}/${NAME}/extra`,
    `/covers/${ada.id}`,
    `/covers/`,
    `/covers`,
    `/covers/${ada.id}/`, // Next redirects the trailing slash (308) to the 404 path
    `/covers/..%2f${bob.id}/${NAME}`,
  ];
  for (const path of paths) {
    const res = await get(path, ada.cookie);
    expect([308, 400, 404], path).toContain(res.status);
    const text = await res.text();
    expect(text, path).not.toContain("root:");
    expect(text, path).not.toContain("bob-private");
    expect(text, path).not.toContain("fake-image-bytes");
  }
});
