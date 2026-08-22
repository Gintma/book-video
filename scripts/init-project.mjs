import {access} from "node:fs/promises";
import path from "node:path";
import {parseArgs} from "../src/args.mjs";
import {readJson} from "../src/io.mjs";
import {saveProjectState} from "../src/project-store.mjs";

const root = process.cwd();
const args = parseArgs(process.argv.slice(2));
const source = path.join(root, "data/episode.example.json");
const target = path.join(root, "data/episode.json");

if (!args.force) {
  for (const existing of [target, path.join(root, "data/project.json")]) {
    try {
      await access(existing);
      console.log("Project data already exists; use --force to replace it.");
      process.exit(0);
    } catch {
      // Continue checking.
    }
  }
}

await saveProjectState({root, project: await readJson(source)});
console.log("Created data/episode.json and empty data/generated files from data/episode.example.json");
