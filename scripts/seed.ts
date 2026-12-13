// Development data: `bun run db:seed <email> [--force]` replaces the books of an EXISTING user with the 32 artboard books.
import { createHash, randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import sharp from "sharp";
import { BOOKS } from "./seed-data";

const args = process.argv.slice(2);
const force = args.includes("--force");
const email = args.find((a) => !a.startsWith("--"));

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

if (!email) fail("Usage: bun run db:seed <email> [--force]");
if (process.env.NODE_ENV === "production" && !force) {
  fail("Refusing to seed with NODE_ENV=production. Pass --force if you really mean it.");
}

const WIDTH = 600;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Greedy word wrap by character count (SVG has no text wrapping). */
function wrap(text: string, max: number) {
  const lines: string[] = [];
  for (const word of text.split(" ")) {
    const last = lines.at(-1);
    if (last !== undefined && (last + " " + word).length <= max) lines[lines.length - 1] = last + " " + word;
    else lines.push(word);
  }
  return lines;
}

const by = (a: string[]) => (a.length > 1 ? a.slice(0, -1).join(", ") + " & " + a[a.length - 1] : a[0]);

async function cover(b: (typeof BOOKS)[number]) {
  const height = Math.round(WIDTH * b.ratio);
  const title = wrap(b.title, 14).map((l, i) => `<tspan x="48" dy="${i ? 76 : 0}">${esc(l)}</tspan>`).join("");
  const authors = wrap(by(b.authors), 30);
  const authorY = height - 48 - (authors.length - 1) * 38;
  const author = authors.map((l, i) => `<tspan x="48" dy="${i ? 38 : 0}">${esc(l)}</tspan>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}">
<rect width="100%" height="100%" fill="${b.bg}"/>
<text x="48" y="120" fill="${b.fg}" font-family="Palatino, Georgia, serif" font-size="68">${title}</text>
<text x="48" y="${authorY}" fill="${b.fg}" font-family="Helvetica, Arial, sans-serif" font-size="30">${author}</text>
</svg>`;
  const bytes = await sharp(Buffer.from(svg)).webp({ quality: 85 }).toBuffer();
  const { width, height: h } = await sharp(bytes).metadata();
  return { bytes, width: width!, height: h! };
}

const { db } = await import("../src/db");
const { author, book, bookAuthor, user } = await import("../src/db/schema");
const { deleteFile, writeFile } = await import("../src/lib/storage");

const [owner] = await db.select({ id: user.id }).from(user).where(eq(user.email, email));
if (!owner) fail(`No user with email ${email}. Sign up first; the seed never creates accounts.`);

// New covers first (their names carry the new book ids), swap the rows in one transaction, then drop the old files.
const authors = new Map<string, string>();
const bookRows: (typeof book.$inferInsert)[] = [];
const links: (typeof bookAuthor.$inferInsert)[] = [];
const written: string[][] = [];
let old: { coverKey: string }[] = [];
try {
  for (const b of BOOKS) {
    const id = randomUUID();
    const { bytes, width, height } = await cover(b);
    const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 16);
    const segments = [owner.id, `${id}-${hash}.webp`];
    await writeFile(segments, bytes);
    written.push(segments);
    bookRows.push({
      id,
      userId: owner.id,
      title: b.title,
      status: b.status,
      format: b.format,
      coverKey: segments.join("/"),
      coverWidth: width,
      coverHeight: height,
      createdAt: new Date(`${b.date}T12:00:00Z`),
    });
    b.authors.forEach((name, position) => {
      if (!authors.has(name)) authors.set(name, randomUUID());
      links.push({ bookId: id, authorId: authors.get(name)!, position });
    });
  }

  old = await db.transaction(async (tx) => {
    const previous = await tx.select({ coverKey: book.coverKey }).from(book).where(eq(book.userId, owner.id));
    await tx.delete(book).where(eq(book.userId, owner.id));
    await tx.delete(author).where(eq(author.userId, owner.id));
    await tx.insert(author).values([...authors].map(([name, id]) => ({ id, userId: owner.id, name })));
    await tx.insert(book).values(bookRows);
    await tx.insert(bookAuthor).values(links);
    return previous;
  });
} catch (error) {
  // The swap did not commit: drop the new files so a failed run leaves no orphans.
  for (const segments of written) await deleteFile(segments).catch(() => {});
  await db.$client.end();
  throw error;
}
await db.$client.end();

// After the commit the new covers are referenced by the new rows: a failed old-file delete only warns.
for (const { coverKey } of old) {
  await deleteFile(coverKey.split("/")).catch((error: Error) =>
    console.warn(`Could not delete old cover ${coverKey}: ${error.message}`),
  );
}
console.log(`Seeded ${bookRows.length} books, ${authors.size} authors and ${written.length} covers for ${email}; replaced ${old.length} old books.`);
