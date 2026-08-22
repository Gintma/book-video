import {readFile} from "node:fs/promises";
import path from "node:path";
import {parseArgs} from "../src/args.mjs";
import {validateNarrationCopy} from "../src/copy.mjs";
import {withDefaults} from "../src/project.mjs";
import {loadProjectState} from "../src/project-store.mjs";

const args = parseArgs();
const root = process.cwd();
const projectFile = args.project || "data/project.json";
const project = withDefaults(await loadProjectState({root, projectFile}));
const scriptPath = path.resolve(root, project.script || "input/script.txt");
const errors = validateNarrationCopy(project, await readFile(scriptPath, "utf8"));
if (errors.length) {
  console.error(errors.map((error) => `- ${error}`).join("\n"));
  process.exitCode = 1;
} else {
  console.log("Narration copy satisfies the configured restrictions.");
}
