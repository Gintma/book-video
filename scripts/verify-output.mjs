import {readFile} from "node:fs/promises";
import path from "node:path";
import {parseArgs} from "../src/args.mjs";
import {writeJson} from "../src/io.mjs";
import {captureCommand} from "../src/process.mjs";
import {withDefaults} from "../src/project.mjs";
import {loadProjectState} from "../src/project-store.mjs";
import {validateOutputReport} from "../src/verify.mjs";

const args = parseArgs();
const root = process.cwd();
const project = withDefaults(await loadProjectState({root, projectFile: args.project || "data/project.json"}));
const output = path.resolve(root, String(args.output || `exports/${project.slug}-${project.format.preset}.mp4`));
const html = await readFile(path.resolve(root, "index.html"), "utf8");
const rootDuration = Number(html.match(/id="root"[^>]+data-duration="([^"]+)"/)?.[1] ?? 0);
const narrationSlotDuration = Number(html.match(/id="narration"[^>]+data-duration="([^"]+)"/)?.[1] ?? 0);
const probe = async (file) => JSON.parse((await captureCommand("ffprobe", [
  "-v", "error", "-show_streams", "-show_format", "-of", "json", file,
], {cwd: root})).stdout);
const report = validateOutputReport({
  project,
  outputProbe: await probe(output),
  narrationProbe: await probe(path.resolve(root, project.audio.narration)),
  rootDuration,
  narrationSlotDuration,
});
report.output = path.relative(root, output).split(path.sep).join("/");
report.checkedAt = new Date().toISOString();
await writeJson(`${output}.verify.json`, report);
if (!report.ok) {
  console.error(report.errors.map((error) => `- ${error}`).join("\n"));
  process.exitCode = 1;
} else {
  console.log(`Verified ${report.output}: ${report.width}x${report.height}, ${report.fps} fps, ${report.outputDuration.toFixed(2)}s, video+audio OK.`);
}
