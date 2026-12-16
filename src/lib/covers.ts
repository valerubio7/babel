import { randomBytes } from "node:crypto";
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

// Raster formats sharp reports for user uploads ("heif" covers AVIF; the bundled libheif cannot decode HEVC HEIC). SVG, PDF and the rest are refused.
const UPLOAD_FORMATS = new Set(["jpeg", "png", "webp", "heif", "gif", "tiff"]);

/** Like `processCover` for a file the user uploaded: sharp must report a raster format (never SVG), animated images keep their first frame. */
export async function processUpload(bytes: Uint8Array) {
  const { format } = await sharp(bytes, { limitInputPixels: MAX_INPUT_PIXELS }).metadata();
  if (!format || !UPLOAD_FORMATS.has(format)) throw new Error(`Unsupported upload format: ${format}`);
  return processCover(bytes);
}

/** Writes the WebP as `<bookId>-<16 random hex>.webp` and returns the cover key `<userId>/<file>`. The name is never derived from the content: two saves (even of the same bytes) never share a key, so deleting one book's old cover can never remove the file another save just wrote. */
export async function saveCover(userId: string, bookId: string, bytes: Uint8Array) {
  const segments = [userId, `${bookId}-${randomBytes(8).toString("hex")}.webp`];
  await writeFile(segments, bytes);
  return segments.join("/");
}
