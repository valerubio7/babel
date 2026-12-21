import { expect, test } from "bun:test";
import {
  authorLine,
  bookLabel,
  countBooks,
  filterBooks,
  parseFilters,
  summary,
  toQuery,
  viewTitle,
  type LibraryBook,
} from "../src/features/books/filters";
import { columnsFor, placeColumns } from "../src/features/books/masonry-layout";

const b = (id: string, title: string, authors: string[], status: LibraryBook["status"], format: LibraryBook["format"]): LibraryBook => ({
  id,
  title,
  authors,
  status,
  format,
  createdAt: new Date("2026-12-09T12:00:00Z"),
  coverWidth: 600,
  coverHeight: 900,
  coverUrl: `/covers/u/${id}.webp`,
});
const BOOKS = [
  b("1", "Nuestra parte de noche", ["Mariana Enriquez"], "reading", "physical"),
  b("2", "Left Hand", ["Ursula K. Le Guin"], "reading", "digital"),
  b("3", "Rayuela", ["Julio Cortázar"], "pending", "physical"),
  b("4", "El Aleph", ["Jorge Luis Borges"], "finished", "physical"),
  b("5", "Ficciones", ["Jorge Luis Borges"], "finished", "digital"),
];
const ALL = { status: "all", format: "all", q: "" } as const;
const ids = (xs: LibraryBook[]) => xs.map((x) => x.id);

test("parseFilters reads the URL and falls back to All on unknown values", () => {
  expect(parseFilters(new URLSearchParams("status=reading&format=digital&q=borges"))).toEqual({ status: "reading", format: "digital", q: "borges" });
  expect(parseFilters(new URLSearchParams("status=bogus&format=x"))).toEqual(ALL);
  expect(parseFilters(new URLSearchParams(""))).toEqual(ALL);
});

test("toQuery omits defaults and keeps the rest", () => {
  expect(toQuery(ALL)).toBe("");
  expect(toQuery({ status: "reading", format: "all", q: "" })).toBe("?status=reading");
  expect(toQuery({ status: "all", format: "digital", q: "a b" })).toBe("?format=digital&q=a+b");
});

test("filterBooks: status, format and search combine; search ignores accents and case, over title and authors", () => {
  expect(ids(filterBooks(BOOKS, ALL))).toEqual(["1", "2", "3", "4", "5"]);
  expect(ids(filterBooks(BOOKS, { ...ALL, status: "reading" }))).toEqual(["1", "2"]);
  expect(ids(filterBooks(BOOKS, { ...ALL, format: "digital" }))).toEqual(["2", "5"]);
  expect(ids(filterBooks(BOOKS, { ...ALL, q: "BORGES" }))).toEqual(["4", "5"]);
  expect(ids(filterBooks(BOOKS, { ...ALL, q: "cortazar" }))).toEqual(["3"]);
  expect(ids(filterBooks(BOOKS, { ...ALL, q: "CORTÁZAR" }))).toEqual(["3"]);
  expect(ids(filterBooks(BOOKS, { ...ALL, q: "  rayuela " }))).toEqual(["3"]);
  expect(ids(filterBooks(BOOKS, { ...ALL, q: "noche" }))).toEqual(["1"]);
  expect(ids(filterBooks(BOOKS, { status: "finished", format: "digital", q: "jorge" }))).toEqual(["5"]);
  expect(filterBooks(BOOKS, { ...ALL, q: "zzz" })).toEqual([]);
});

test("countBooks: each group ignores its own filter but applies the other and the search", () => {
  expect(countBooks(BOOKS, ALL)).toEqual({
    status: { all: 5, pending: 1, reading: 2, finished: 2 },
    format: { all: 5, physical: 3, digital: 2 },
  });
  const c = countBooks(BOOKS, { status: "reading", format: "digital", q: "" });
  expect(c.status).toEqual({ all: 2, pending: 0, reading: 1, finished: 1 }); // format applied, status ignored
  expect(c.format).toEqual({ all: 2, physical: 1, digital: 1 }); // status applied, format ignored
  expect(countBooks(BOOKS, { ...ALL, q: "borges" }).status.finished).toBe(2);
});

test("summary text for the live region", () => {
  expect(summary(5, 5)).toBe("5 books");
  expect(summary(2, 5)).toBe("Showing 2 of 5 books");
  expect(summary(1, 1)).toBe("1 book");
  expect(summary(0, 5)).toBe("Showing 0 of 5 books");
});

test("viewTitle: All books, one label, or both joined", () => {
  expect(viewTitle(ALL)).toBe("All books");
  expect(viewTitle({ ...ALL, q: "borges" })).toBe("All books");
  expect(viewTitle({ ...ALL, status: "finished" })).toBe("Finished");
  expect(viewTitle({ ...ALL, format: "physical" })).toBe("Physical");
  expect(viewTitle({ status: "reading", format: "digital", q: "" })).toBe("Reading · Digital");
});

test("authorLine and bookLabel follow 07", () => {
  expect(authorLine(["A"])).toBe("A");
  expect(authorLine(["A", "B", "C"])).toBe("A, B & C");
  expect(authorLine([])).toBe("");
  expect(bookLabel(BOOKS[1])).toBe("Left Hand, by Ursula K. Le Guin. Reading, Digital. Added Dec 9, 2026.");
  expect(bookLabel({ ...BOOKS[1], authors: [] })).toBe("Left Hand. Reading, Digital. Added Dec 9, 2026.");
});

test("columnsFor: min column 190, 2+ columns, gap 34 (17 under 600px)", () => {
  expect(columnsFor(1312)).toEqual({ cols: 6, gap: 34, colWidth: (1312 - 34 * 5) / 6 });
  expect(columnsFor(342)).toEqual({ cols: 2, gap: 17, colWidth: (342 - 17) / 2 });
  expect(columnsFor(100).cols).toBe(2);
  expect(columnsFor(600).gap).toBe(34);
  expect(columnsFor(599).gap).toBe(17);
});

test("placeColumns: shortest column first, ties go to the leftmost, height drops the trailing gap", () => {
  const out = placeColumns([100, 50, 50, 10], { cols: 2, gap: 10, colWidth: 100 });
  expect(out.positions).toEqual([
    { x: 0, y: 0 },
    { x: 110, y: 0 },
    { x: 110, y: 60 },
    { x: 0, y: 110 }, // column 0 (110) is now shorter than column 1 (120)
  ]);
  expect(out.height).toBe(120); // max(130, 120) minus the trailing gap
  expect(placeColumns([], { cols: 3, gap: 10, colWidth: 100 })).toEqual({ positions: [], height: 0 });
  // fewer items than columns: leftmost columns first
  expect(placeColumns([5, 5], { cols: 3, gap: 1, colWidth: 10 }).positions).toEqual([{ x: 0, y: 0 }, { x: 11, y: 0 }]);
});
