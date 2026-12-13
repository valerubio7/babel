import { lstat, mkdir, readFile as fsRead, realpath, unlink, writeFile as fsWrite } from "node:fs/promises";
import { resolve, sep } from "node:path";

/** A path that is not exactly `[directory, file]` in the allowed shape, or that resolves outside COVERS_DIR. */
export class InvalidPathError extends Error {
  constructor() {
    super("Invalid storage path");
  }
}

// Strict allow-list: no dots, separators or percent signs in the directory; the file is `<id>-<16 hex>.webp`.
const DIR = /^[A-Za-z0-9_-]{1,64}$/;
const FILE = /^[A-Za-z0-9_-]{1,64}-[0-9a-f]{16}\.webp$/;

function coversDir() {
  const dir = process.env.COVERS_DIR;
  if (!dir) throw new Error("COVERS_DIR is not set. Use a folder for cover files (./data/covers in development).");
  return resolve(dir);
}

/** Absolute path for server-built segments; throws InvalidPathError for anything else or any symlink escape. */
async function pathFor(segments: string[], { createDir = false } = {}) {
  if (segments.length !== 2 || !DIR.test(segments[0]) || !FILE.test(segments[1])) throw new InvalidPathError();
  const root = coversDir();
  const dir = resolve(root, segments[0]);
  const file = resolve(dir, segments[1]);
  if (!file.startsWith(root + sep)) throw new InvalidPathError();
  if (createDir) await mkdir(dir, { recursive: true });
  // Symlinks: the real directory and the file itself must stay inside the real COVERS_DIR.
  const realRoot = await realpath(root).catch(() => root);
  const realDir = await realpath(dir).catch((e: NodeJS.ErrnoException) => (e.code === "ENOENT" ? null : Promise.reject(e)));
  if (realDir && !realDir.startsWith(realRoot + sep)) throw new InvalidPathError();
  const info = await lstat(file).catch((e: NodeJS.ErrnoException) => (e.code === "ENOENT" ? null : Promise.reject(e)));
  if (info && !info.isFile()) throw new InvalidPathError();
  return file;
}

/** File bytes, or null when the file does not exist. */
export async function readFile(segments: string[]) {
  const file = await pathFor(segments);
  return fsRead(file).catch((e: NodeJS.ErrnoException) => (e.code === "ENOENT" ? null : Promise.reject(e)));
}

export async function writeFile(segments: string[], bytes: Uint8Array) {
  await fsWrite(await pathFor(segments, { createDir: true }), bytes);
}

/** Deletes the file; a missing file is not an error. */
export async function deleteFile(segments: string[]) {
  await unlink(await pathFor(segments)).catch((e: NodeJS.ErrnoException) => {
    if (e.code !== "ENOENT") throw e;
  });
}
