import type { listBooks } from "./queries";

export type LibraryBook = Awaited<ReturnType<typeof listBooks>>[number];
export type Status = LibraryBook["status"];
export type Format = LibraryBook["format"];
export type Filters = { status: Status | "all"; format: Format | "all"; q: string };

export const STATUS_LABEL: Record<Status, string> = { pending: "Pending", reading: "Reading", finished: "Finished" };
export const FORMAT_LABEL: Record<Format, string> = { physical: "Physical", digital: "Digital" };

export function parseFilters(params: { get(name: string): string | null }): Filters {
  const status = params.get("status");
  const format = params.get("format");
  return {
    status: status && Object.hasOwn(STATUS_LABEL, status) ? (status as Status) : "all",
    format: format && Object.hasOwn(FORMAT_LABEL, format) ? (format as Format) : "all",
    q: params.get("q") ?? "",
  };
}

export function toQuery({ status, format, q }: Filters) {
  const params = new URLSearchParams();
  if (status !== "all") params.set("status", status);
  if (format !== "all") params.set("format", format);
  if (q) params.set("q", q);
  const s = params.toString();
  return s ? `?${s}` : "";
}

// Accent- and case-insensitive: "CORTÁZAR" matches "cortazar".
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

type Ignore = "status" | "format" | undefined;
function matches(book: LibraryBook, f: Filters, ignore?: Ignore) {
  return (
    (ignore === "status" || f.status === "all" || book.status === f.status) &&
    (ignore === "format" || f.format === "all" || book.format === f.format) &&
    (!f.q.trim() || norm(`${book.title} ${book.authors.join(" ")}`).includes(norm(f.q.trim())))
  );
}

export const filterBooks = (books: LibraryBook[], f: Filters) => books.filter((b) => matches(b, f));

/** Pill counts: each group ignores its own selection but applies the other group and the search. */
export function countBooks(books: LibraryBook[], f: Filters) {
  const count = (ignore: Ignore, pick: (b: LibraryBook) => boolean) => books.filter((b) => matches(b, f, ignore) && pick(b)).length;
  return {
    status: {
      all: count("status", () => true),
      pending: count("status", (b) => b.status === "pending"),
      reading: count("status", (b) => b.status === "reading"),
      finished: count("status", (b) => b.status === "finished"),
    },
    format: {
      all: count("format", () => true),
      physical: count("format", (b) => b.format === "physical"),
      digital: count("format", (b) => b.format === "digital"),
    },
  };
}

/** Heading of the library view: "All books", one label, or "Reading · Digital" when both filters are set. */
export const viewTitle = ({ status, format }: Filters) =>
  status === "all" && format === "all" ? "All books" : [status === "all" ? null : STATUS_LABEL[status], format === "all" ? null : FORMAT_LABEL[format]].filter(Boolean).join(" · ");

export const summary = (shown: number, total: number) => {
  const noun = total === 1 ? "book" : "books";
  return shown === total ? `${total} ${noun}` : `Showing ${shown} of ${total} ${noun}`;
};

export const authorLine = (a: string[]) => (a.length > 1 ? `${a.slice(0, -1).join(", ")} & ${a[a.length - 1]}` : (a[0] ?? ""));

// UTC so the server and the browser print the same date.
const fmtDate = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

export const bookLabel = (b: LibraryBook) =>
  `${b.title}${b.authors.length ? `, by ${authorLine(b.authors)}` : ""}. ${STATUS_LABEL[b.status]}, ${FORMAT_LABEL[b.format]}. Added ${fmtDate(b.createdAt)}.`;
