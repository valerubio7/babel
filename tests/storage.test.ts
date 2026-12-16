import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdir, mkdtemp, readdir, rm, symlink, writeFile as fsWrite } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deleteFile, InvalidPathError, readFile, writeFile } from "../src/lib/storage";

let root = "";
let outside = "";
const bytes = Buffer.from("webp-bytes");
const ID = "abc123";
const NAME = "0f8fad5b-d9cb-469f-a165-70867728950e-0123456789abcdef.webp";

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "babel-covers-"));
  outside = await mkdtemp(join(tmpdir(), "babel-outside-"));
  process.env.COVERS_DIR = root;
});

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
  await rm(outside, { recursive: true, force: true });
});

test("write, read and delete a file", async () => {
  await writeFile([ID, NAME], bytes);
  expect(await readFile([ID, NAME])).toEqual(bytes);
  await deleteFile([ID, NAME]);
  expect(await readFile([ID, NAME])).toBeNull();
  await deleteFile([ID, NAME]); // deleting a missing file is not an error
});

const bad: [string, string[]][] = [
  ["dot-dot", [ID, ".."]],
  ["dot-dot as user", ["..", NAME]],
  ["dot-dot traversal in name", [ID, `../../x-0123456789abcdef.webp`]],
  ["encoded dot-dot", [ID, "%2e%2e"]],
  ["encoded separator", [ID, "..%2f..%2fetc%2fpasswd"]],
  ["absolute segment", ["/etc", "passwd"]],
  ["absolute name", [ID, "/etc/passwd"]],
  ["backslash", [ID, "..\\..\\x-0123456789abcdef.webp"]],
  ["slash inside segment", ["a/b", NAME]],
  ["empty segment", ["", NAME]],
  ["wrong extension", [ID, "a-0123456789abcdef.png"]],
  ["missing hash", [ID, "a.webp"]],
  ["NUL byte", [ID, "a\0-0123456789abcdef.webp"]],
  ["one segment", [NAME]],
  ["three segments", [ID, "x", NAME]],
  ["no segments", []],
];

for (const [label, segments] of bad) {
  test(`rejects ${label}`, async () => {
    await expect(readFile(segments)).rejects.toBeInstanceOf(InvalidPathError);
    await expect(writeFile(segments, bytes)).rejects.toBeInstanceOf(InvalidPathError);
    await expect(deleteFile(segments)).rejects.toBeInstanceOf(InvalidPathError);
    expect(await readdir(root)).not.toContain("x-0123456789abcdef.webp");
    expect(await readdir(tmpdir()).then((f) => f.includes("x-0123456789abcdef.webp"))).toBe(false);
  });
}

test("rejects a user directory that is a symlink out of COVERS_DIR", async () => {
  await fsWrite(join(outside, NAME), "secret");
  await symlink(outside, join(root, "evil"));
  await expect(readFile(["evil", NAME])).rejects.toBeInstanceOf(InvalidPathError);
  await expect(writeFile(["evil", "w-0123456789abcdef.webp"], bytes)).rejects.toBeInstanceOf(InvalidPathError);
  expect(await readdir(outside)).toEqual([NAME]);
});

test("rejects a file that is a symlink out of COVERS_DIR", async () => {
  await mkdir(join(root, "u2"));
  await fsWrite(join(outside, "target"), "secret");
  await symlink(join(outside, "target"), join(root, "u2", NAME));
  await expect(readFile(["u2", NAME])).rejects.toBeInstanceOf(InvalidPathError);
  await expect(writeFile(["u2", NAME], bytes)).rejects.toBeInstanceOf(InvalidPathError);
  expect(await Bun.file(join(outside, "target")).text()).toBe("secret");
});

test("a missing COVERS_DIR is a clear error", async () => {
  const saved = process.env.COVERS_DIR;
  delete process.env.COVERS_DIR;
  try {
    await expect(readFile([ID, NAME])).rejects.toThrow("COVERS_DIR is not set");
  } finally {
    process.env.COVERS_DIR = saved;
  }
});
