import path from "node:path";
import {parseArgs} from "../src/args.mjs";
import {ensureParent} from "../src/io.mjs";
import {runCommand} from "../src/process.mjs";
import {loadProjectState} from "../src/project-store.mjs";

const args = parseArgs();
const root = process.cwd();
const quality = String(args.quality || "high");
const project = await loadProjectState({root});
const directory = quality === "draft" ? "previews" : "exports";
const output = String(args.output || `${directory}/${project.slug}-${project.format.preset}.mp4`);
await ensureParent(path.resolve(root, output));

await runCommand(process.execPath, ["scripts/build-composition.mjs"], {cwd: root});
await runCommand("npm", ["test"], {cwd: root});
await runCommand("npm", ["run", "check"], {cwd: root});
await runCommand("npx", ["--yes", "hyperframes@0.7.72", "render", "--quality", quality, "--output", output], {cwd: root});
await runCommand(process.execPath, ["scripts/verify-output.mjs", "--output", output], {cwd: root});
console.log(`Render complete: ${output}`);
