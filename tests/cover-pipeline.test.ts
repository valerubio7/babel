import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { processCover, saveCover } from "../src/lib/covers";

const image = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: { r: 200, g: 30, b: 30 } } });

test("output is WebP and the returned width/height match the output metadata", async () => {
  const out = await processCover(await image(300, 450).png().toBuffer());
  const meta = await sharp(out.bytes).metadata();
  expect(meta.format).toBe("webp");
  expect([out.width, out.height]).toEqual([meta.width!, meta.height!]);
});

test("a 2000 px wide image is resized to 800 wide, keeping the ratio", async () => {
  const out = await processCover(await image(2000, 3000).jpeg().toBuffer());
  expect([out.width, out.height]).toEqual([800, 1200]);
});

test("a 300 px wide image is not enlarged", async () => {
  const out = await processCover(await image(300, 450).png().toBuffer());
  expect([out.width, out.height]).toEqual([300, 450]);
});

test("EXIF orientation 6 is applied: a 100x50 JPEG comes out 50x100", async () => {
  const out = await processCover(await image(100, 50).jpeg().withMetadata({ orientation: 6 }).toBuffer());
  expect([out.width, out.height]).toEqual([50, 100]);
  expect((await sharp(out.bytes).metadata()).orientation).toBeUndefined();
});

test("non-image bytes are rejected whatever they claim to be", async () => {
  for (const bytes of [Buffer.from("<html>hello</html>"), Buffer.from("GIF89a-not-really"), Buffer.alloc(0), Buffer.from("%PDF-1.4 ...")]) {
    await expect(processCover(bytes)).rejects.toThrow();
  }
});

test("a decompression bomb (tiny file, huge pixel count) is rejected", async () => {
  const bomb = await sharp(Buffer.alloc(9000 * 9000), { raw: { width: 9000, height: 9000, channels: 1 } }).png({ compressionLevel: 9 }).toBuffer();
  expect(bomb.byteLength).toBeLessThan(1024 * 1024);
  await expect(processCover(bomb)).rejects.toThrow(/pixel/i);
});

let root = "";
beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "babel-covers-pipeline-"));
  process.env.COVERS_DIR = root;
});
afterAll(() => rm(root, { recursive: true, force: true }));

test("saveCover writes <bookId>-<16 random hex>.webp under the user and returns the key; the same bytes never share a key", async () => {
  const bytes = (await processCover(await image(300, 450).png().toBuffer())).bytes;
  const bookId = "0f8fad5b-d9cb-469f-a165-70867728950e";
  const key = await saveCover("user123", bookId, bytes);
  expect(key).toMatch(new RegExp(`^user123/${bookId}-[0-9a-f]{16}\\.webp$`));
  expect(await saveCover("user123", bookId, bytes)).not.toBe(key);
  expect(Buffer.from(await readFile(join(root, key)))).toEqual(Buffer.from(bytes));
});
