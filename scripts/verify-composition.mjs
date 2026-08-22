import path from "node:path";
import {readFile} from "node:fs/promises";
import {loadBuildState} from "../src/build-state.mjs";
import {semanticHtmlHash} from "../src/html-hash.mjs";
import {withDefaults} from "../src/project.mjs";
import {loadProjectState} from "../src/project-store.mjs";
import {compositionInputHash} from "../src/workflow-hash.mjs";

const root = process.cwd();
const project = withDefaults(await loadProjectState({root}));
const compose = (await loadBuildState(root)).stages?.compose;
const errors = [];
if (!compose) {
  errors.push("composition build record is missing; run npm run compose");
} else {
  if (compose.inputHash !== compositionInputHash(project)) {
    errors.push("project data changed after the last composition build; run npm run compose");
  }
  for (const [label, relativePath, expected] of [
    ["index.html", "index.html", compose.indexSemanticHash],
    ["captions", "compositions/captions.html", compose.captionsSemanticHash],
  ]) {
    try {
      const source = await readFile(path.resolve(root, relativePath), "utf8");
      if (!expected || semanticHtmlHash(source) !== expected) {
        errors.push(`${label} was edited after generation; run npm run compose`);
      }
    } catch {
      errors.push(`${label} is missing; run npm run compose`);
    }
  }
}

if (errors.length) {
  console.error(errors.map((error) => `- ${error}`).join("\n"));
  process.exitCode = 1;
} else {
  console.log("Generated composition matches the current episode data.");
}
