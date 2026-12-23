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

// Fold: rail rules live in the desktop query, the phone stack rule in the phone query, and labels fade (never hidden) in the rail.
test("the built CSS scopes the rail and phone fold rules to their media queries", async () => {
  let css = "";
  for await (const file of new Glob(".next/static/**/*.css").scan(".")) css += await Bun.file(file).text();
  // Top-level @media blocks (one nested rule level deep) whose condition matches `cond`.
  const blocks = (cond: RegExp) =>
    [...css.matchAll(/@media\s*([^{]*)\{((?:[^{}]|\{[^{}]*\})*)\}/g)].filter((m) => cond.test(m[1])).map((m) => m[2]).join("\n");
  const desktop = blocks(/^\(min-width:\s*760px\)$|^\(width\s*>=\s*760px\)$/);
  const phone = blocks(/^not all and \(min-width:\s*760px\)$|^\(max-width:\s*759\.98px\)$|^\(width\s*<\s*760px\)$/);
  // Compare with selector escapes removed.
  const plain = (t: string) => t.replace(/\\/g, "");
  expect(plain(desktop)).toContain("data-[rail]:min-[760px]:grid-cols-[72px_minmax(0,1fr)]");
  expect(plain(desktop)).toContain("group-data-[rail]/shell:opacity-0");
  expect(plain(phone)).toContain("group-data-[stack]/shell:hidden");
  expect(plain(css)).not.toMatch(/group-data-\[rail\]\/shell:(hidden|sr-only)/);
  expect(css).not.toContain("761px");
});
