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
import { DEFAULT_ZOOM, ZOOM, justifyRows, stackRows, zoomLevel } from "../src/features/books/grid-layout";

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

test("justifyRows: covers keep their ratio, a full row ends where its height lands closest to the target, the last row is not stretched", () => {
  // gap 34, target cover height 450. A third square overflows 1000px: with it the row would be 310.67px high,
  // without it 483px; 483 is closer to 450, so the third square starts the next row (the last one, not stretched).
  expect(justifyRows([1, 1, 1, 0.5], 1000)).toEqual({
    gap: 34,
    slots: [
      { x: 0, width: 483, row: 0 },
      { x: 517, width: 483, row: 0 },
      { x: 0, width: 450, row: 1 },
      { x: 484, width: 225, row: 1 },
    ],
  });
  // at 1300px, keeping the third square (410.67px) is closer to 450 than leaving it out (633px)
  const h = (1300 - 68) / 3;
  expect(justifyRows([1, 1, 1], 1300).slots).toEqual([
    { x: 0, width: h, row: 0 },
    { x: 445, width: h, row: 0 },
    { x: 889, width: h, row: 0 },
  ]);
  // a cover wider than the container at the target height gets a row of its own, at the full width
  expect(justifyRows([1, 1, 3], 1000).slots).toEqual([
    { x: 0, width: 483, row: 0 },
    { x: 517, width: 483, row: 0 },
    { x: 0, width: 1000, row: 1 },
  ]);
  // under 600px: gap 17, target 230
  expect(justifyRows([1, 1], 342)).toEqual({ gap: 17, slots: [{ x: 0, width: 162.5, row: 0 }, { x: 180, width: 162.5, row: 0 }] });
  expect(justifyRows([0.5, 0.5], 342).slots).toEqual([{ x: 0, width: 115, row: 0 }, { x: 132, width: 115, row: 0 }]);
  expect(justifyRows([], 1000)).toEqual({ gap: 34, slots: [] });
});

test("justifyRows: the zoom scales the target height", () => {
  // zoom 0.5: target 225, so three squares fit in 1300px and stay unstretched as the last row
  expect(justifyRows([1, 1, 1], 1300, 0.5).slots).toEqual([
    { x: 0, width: 225, row: 0 },
    { x: 259, width: 225, row: 0 },
    { x: 518, width: 225, row: 0 },
  ]);
});

test("zoomLevel: a stored level is used only when it is a valid index, else the default (today's size)", () => {
  expect(ZOOM[DEFAULT_ZOOM]).toBe(1);
  expect(zoomLevel(null)).toBe(DEFAULT_ZOOM);
  expect(zoomLevel("0")).toBe(0);
  expect(zoomLevel(String(ZOOM.length - 1))).toBe(ZOOM.length - 1);
  for (const bad of ["", " ", "-1", String(ZOOM.length), "1.5", "abc"]) expect(zoomLevel(bad)).toBe(DEFAULT_ZOOM);
});

test("stackRows: a row is as tall as its tallest card, height drops the trailing gap", () => {
  const slots = [{ x: 0, width: 1, row: 0 }, { x: 1, width: 1, row: 0 }, { x: 0, width: 1, row: 1 }];
  expect(stackRows(slots, [300, 320, 250], 34)).toEqual({ ys: [0, 0, 354], height: 604 });
  expect(stackRows([], [], 34)).toEqual({ ys: [], height: 0 });
});
