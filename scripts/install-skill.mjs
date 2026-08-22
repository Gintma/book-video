import {lstat, mkdir, readlink, realpath, rm, symlink} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {parseArgs} from "../src/args.mjs";

const args = parseArgs();
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = path.join(root, "skills/book-video");
const codexHome = path.resolve(process.env.CODEX_HOME || path.join(os.homedir(), ".codex"));
const target = path.join(codexHome, "skills", "book-video");

await mkdir(path.dirname(target), {recursive: true});

let targetStat = null;
try {
  targetStat = await lstat(target);
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}

if (targetStat) {
  const stat = targetStat;
  if (stat.isSymbolicLink()) {
    const linked = path.resolve(path.dirname(target), await readlink(target));
    let matchesSource = false;
    try {
      matchesSource = await realpath(linked) === await realpath(source);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    if (matchesSource) {
      console.log(`Skill is already installed: ${target}`);
      process.exit(0);
    }
  }
  if (!args.force) {
    throw new Error(`Skill already exists at ${target}; rerun with --force to replace it`);
  }
  await rm(target, {recursive: true, force: true});
}

await symlink(source, target, process.platform === "win32" ? "junction" : "dir");
console.log(`Installed book-video skill: ${target} -> ${source}`);
console.log("Restart Codex so the renamed skill is discovered.");
