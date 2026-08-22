import {parseArgs} from "../src/args.mjs";
import {validateProject} from "../src/project.mjs";
import {loadProjectState} from "../src/project-store.mjs";

const args = parseArgs();
const projectFile = args.project || "data/project.json";
const {project, errors} = validateProject(await loadProjectState({projectFile}), {requireAssets: true});
if (errors.length) {
  console.error(errors.map((error) => `- ${error}`).join("\n"));
  process.exitCode = 1;
} else {
  console.log(`Project is valid: ${project.scenes.length} scenes, ${project.captions.words.length} words.`);
}
