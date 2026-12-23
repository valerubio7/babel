import { expect, test } from "bun:test";
import { Glob } from "bun";

// design/system.md motion tokens: layout moves take 0.5s, cover hover 0.25s. Needs `bun run build` first.
test("the built CSS applies the motion duration tokens", async () => {
  let css = "";
  for await (const file of new Glob(".next/static/**/*.css").scan(".")) css += await Bun.file(file).text();
  expect(css).not.toBe("");
  expect(css).toMatch(/transition-duration:\s*var\(--duration-layout\)/);
  expect(css).toMatch(/transition-duration:\s*var\(--duration-hover\)/);
});

// Motion pass: fast color feedback, enter animations, and one reduced-motion rule that snaps them all to the end state.
test("the built CSS has the enter motion tokens, keyframes and a reduced-motion switch-off", async () => {
  let css = "";
  for await (const file of new Glob(".next/static/**/*.css").scan(".")) css += await Bun.file(file).text();
  expect(css).toContain("--duration-fast");
  expect(css).toContain("--duration-enter");
  expect(css).toContain("--ease-out");
  expect(css).toContain("@keyframes fade-in");
  expect(css).toContain("@keyframes rise-in");
  const reduced = css.match(/@media \(prefers-reduced-motion:\s*reduce\)\s*\{(?:[^{}]|\{[^{}]*\})*\}/g)?.join("") ?? "";
  expect(reduced).toMatch(/animation:\s*none/);
  expect(reduced).toMatch(/transition:\s*none/);
});
