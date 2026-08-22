import {readdir, unlink} from "node:fs/promises";
import path from "node:path";
import {parseArgs} from "../src/args.mjs";
import {auditProjectAssets} from "../src/assets.mjs";
import {loadProjectState} from "../src/project-store.mjs";

const args = parseArgs();
const root = process.cwd();
const project = await loadProjectState({root});
const audit = await auditProjectAssets({root, project});
const targets = [...audit.unreferenced];

async function addDirectoryFiles(relativeDirectory) {
  let entries = [];
  try {
    entries = await readdir(path.resolve(root, relativeDirectory), {withFileTypes: true});
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  for (const entry of entries) {
    if (entry.isFile()) targets.push(`${relativeDirectory}/${entry.name}`);
  }
}

if (args.renders) await addDirectoryFiles("renders");
if (args.previews) await addDirectoryFiles("previews");
const uniqueTargets = [...new Set(targets)].sort();
if (!uniqueTargets.length) {
  console.log("Nothing to clean.");
} else if (!args.apply) {
  console.log(`Dry run: ${uniqueTargets.length} file(s) would be removed:\n${uniqueTargets.map((file) => `- ${file}`).join("\n")}`);
  console.log("Run again with --apply to delete exactly these files.");
} else {
  for (const file of uniqueTargets) await unlink(path.resolve(root, file));
  console.log(`Removed ${uniqueTargets.length} unreferenced or explicitly selected temporary file(s).`);
}
