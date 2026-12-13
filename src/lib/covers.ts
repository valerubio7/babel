import { createHash } from "node:crypto";
import sharp from "sharp";
import { writeFile } from "./storage";

const MAX_WIDTH = 800;
// 50 megapixels covers a modern phone photo; a bomb (tiny file, billions of pixels) is refused before decoding.
const MAX_INPUT_PIXELS = 50_000_000;

/** Decodes with sharp (never trusts the MIME type), applies EXIF rotation, resizes to max 800 px wide and encodes WebP. Throws when the bytes are not an acceptable image. */
export async function processCover(bytes: Uint8Array) {
  const out = await sharp(bytes, { limitInputPixels: MAX_INPUT_PIXELS })
    .rotate()
    .resize({ width: MAX_WIDTH, withoutEnlargement: true })
    .webp({ quality: 85 })
    .toBuffer();
  const { width, height } = await sharp(out).metadata();
  return { bytes: out, width: width!, height: height! };
}

/** Writes the WebP as `<bookId>-<sha256 first 16 hex>.webp` and returns the cover key `<userId>/<file>`. */
export async function saveCover(userId: string, bookId: string, bytes: Uint8Array) {
  const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 16);
  const segments = [userId, `${bookId}-${hash}.webp`];
  await writeFile(segments, bytes);
  return segments.join("/");
}
