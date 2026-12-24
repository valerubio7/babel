import { afterAll, beforeAll, expect, test } from "bun:test";
import { resetDb, startApp, stopApp } from "./helpers";

// Needs a production build first (`bun run build`). Own port: this server runs with CLIENT_IP_HEADER=cf-connecting-ip.
const PORT = 3198;
const BASE = `http://127.0.0.1:${PORT}`;
let server: ReturnType<typeof Bun.spawn>;

beforeAll(async () => {
  await resetDb();
  server = await startApp(PORT, { CLIENT_IP_HEADER: "cf-connecting-ip" });
}, 60_000);

afterAll(() => stopApp(server));

const wrongSignIn = (headers: Record<string, string>) =>
  fetch(BASE + "/api/auth/sign-in/email", {
    method: "POST",
    headers: { "content-type": "application/json", origin: "http://localhost:3000", ...headers },
    body: JSON.stringify({ email: "nobody@example.com", password: "wrong-password" }),
  });

test("with CLIENT_IP_HEADER=cf-connecting-ip the limit is keyed on cf-connecting-ip, whatever x-real-ip says", async () => {
  const cf = "203.0.113.71";
  for (let i = 0; i < 3; i++) expect((await wrongSignIn({ "cf-connecting-ip": cf, "x-real-ip": `198.51.100.${i + 1}` })).status).toBe(401);
  expect((await wrongSignIn({ "cf-connecting-ip": cf, "x-real-ip": "198.51.100.200" })).status).toBe(429);
  expect((await wrongSignIn({ "cf-connecting-ip": "203.0.113.72", "x-real-ip": "198.51.100.1" })).status).toBe(401);
});
