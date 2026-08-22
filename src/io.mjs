import {mkdir, readFile, rename, writeFile} from "node:fs/promises";
import path from "node:path";

export async function readJson(filePath) {
  return JSON.parse(await readFile(filePath, "utf8"));
}

export async function writeJson(filePath, value) {
  await mkdir(path.dirname(filePath), {recursive: true});
  const temporary = `${filePath}.tmp`;
  await writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  await rename(temporary, filePath);
}

export async function ensureParent(filePath) {
  await mkdir(path.dirname(filePath), {recursive: true});
}

export function rootPath(root, filePath) {
  return path.resolve(root, filePath);
}

export function toWebPath(filePath) {
  return filePath.split(path.sep).join("/");
}
