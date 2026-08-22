import {createHash} from "node:crypto";
import {readFile} from "node:fs/promises";

function canonicalize(value) {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, canonicalize(value[key])]),
    );
  }
  return value;
}

export function stableStringify(value) {
  return JSON.stringify(canonicalize(value));
}

export function sha256(value) {
  const contents = Buffer.isBuffer(value) ? value : Buffer.from(stableStringify(value));
  return createHash("sha256").update(contents).digest("hex");
}

export async function hashFile(filePath) {
  return sha256(await readFile(filePath));
}
