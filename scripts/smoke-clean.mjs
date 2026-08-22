import {mkdtemp, readFile, rm} from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {captureCommand, runCommand} from "../src/process.mjs";

const root = process.cwd();
const temporaryRoot = await mkdtemp(path.join(os.tmpdir(), "book-video-smoke-"));

try {
  const packed = await captureCommand("npm", ["pack", "--json", "--pack-destination", temporaryRoot], {cwd: root});
  const [{filename}] = JSON.parse(packed.stdout);
  const archive = path.join(temporaryRoot, filename);
  await runCommand("tar", ["-xzf", archive, "-C", temporaryRoot], {cwd: root});
  const project = path.join(temporaryRoot, "package");
  await runCommand("npm", ["install", "--ignore-scripts"], {cwd: project});
  await runCommand("npm", ["run", "demo"], {cwd: project});
  await runCommand("npm", ["run", "validate:project"], {cwd: project});
  await runCommand("npm", ["run", "validate:copy"], {cwd: project});
  await runCommand("npm", ["run", "verify:composition"], {cwd: project});
  const generated = JSON.parse(await readFile(path.join(project, "data/project.json"), "utf8"));
  console.log(`Clean-package smoke test passed: ${generated.scenes.length} scenes.`);
} finally {
  await rm(temporaryRoot, {recursive: true, force: true});
}
