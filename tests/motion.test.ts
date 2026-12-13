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
