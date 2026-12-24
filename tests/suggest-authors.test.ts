import { expect, test } from "bun:test";
import { suggestAuthors } from "../src/features/books/suggest-authors";

const NAMES = ["Gregory Rabassa", "Jorge Luis Borges", "Julio Cortázar", "Juan Rulfo", "Mariana Enriquez"];

test("ignores case and accents in both the text and the names", () => {
  expect(suggestAuthors("cortazar", NAMES)).toEqual(["Julio Cortázar"]);
  expect(suggestAuthors("MARIANA ENRÍQUEZ", NAMES)).toEqual([]); // exact once normalized: nothing to suggest
  expect(suggestAuthors("julio cortá", NAMES)).toEqual(["Julio Cortázar"]);
});

test("matches any word of the name, not only the start", () => {
  expect(suggestAuthors("borges", NAMES)).toEqual(["Jorge Luis Borges"]);
  expect(suggestAuthors("luis jor", NAMES)).toEqual(["Jorge Luis Borges"]);
});

test("tolerates small typos", () => {
  expect(suggestAuthors("Borjes", NAMES)).toEqual(["Jorge Luis Borges"]);
  expect(suggestAuthors("Cortasar", NAMES)).toEqual(["Julio Cortázar"]);
  expect(suggestAuthors("Rabasa", NAMES)).toEqual(["Gregory Rabassa"]);
  expect(suggestAuthors("xyz", NAMES)).toEqual([]);
});

test("an exact existing name (any case or accents) needs no suggestion", () => {
  expect(suggestAuthors("Julio Cortázar", NAMES)).toEqual([]);
  expect(suggestAuthors("  julio cortazar ", NAMES)).toEqual([]);
});

test("empty or blank text suggests nothing", () => {
  expect(suggestAuthors("", NAMES)).toEqual([]);
  expect(suggestAuthors("   ", NAMES)).toEqual([]);
});

test("best first, and at most `limit` (default 5)", () => {
  const names = ["Ana Juan", "Juana Ramos", "Juan", "Juanita Perez"];
  expect(suggestAuthors("jua", names, 10)[0]).toBe("Juan");
  expect(suggestAuthors("jua", names, 2)).toHaveLength(2);
  const many = Array.from({ length: 9 }, (_, i) => `Autor ${i}`);
  expect(suggestAuthors("autor", many)).toHaveLength(5);
});

test("a name that starts with the text outranks one that only contains it", () => {
  expect(suggestAuthors("lu", ["Jorge Luis Borges", "Luis Sepúlveda"])).toEqual(["Luis Sepúlveda", "Jorge Luis Borges"]);
});
