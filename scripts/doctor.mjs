import {access, readFile} from "node:fs/promises";
import {spawnSync} from "node:child_process";
import path from "node:path";

const root = process.cwd();
const failures = [];
const warnings = [];

const nodeMajor = Number.parseInt(process.versions.node.split(".")[0], 10);
if (nodeMajor < 22) failures.push(`Node.js 22+ is required; found ${process.versions.node}`);

for (const command of ["ffmpeg", "ffprobe"]) {
  const result = spawnSync(command, ["-version"], {stdio: "ignore"});
  if (result.error || result.status !== 0) failures.push(`${command} is not available on PATH`);
}

for (const file of [
  "assets/fonts/noto-sans-sc-variable.ttf",
  "assets/fonts/noto-serif-sc-variable.ttf",
  "assets/fonts/weibei-sc-bold.otf",
  "compositions/ripple-waves.html",
  "data/episode.example.json",
]) {
  try {
    await access(path.join(root, file));
  } catch {
    failures.push(`required project file is missing: ${file}`);
  }
}

try {
  const env = await readFile(path.join(root, ".env.local"), "utf8");
  for (const key of ["MINIMAX_API_KEY", "PEXELS_API_KEY"]) {
    if (!new RegExp(`^${key}=.+$`, "m").test(env)) warnings.push(`${key} is not configured`);
  }
} catch {
  warnings.push(".env.local is missing; live voice and image generation will be unavailable");
}

for (const warning of warnings) console.warn(`WARN: ${warning}`);
if (failures.length) {
  for (const failure of failures) console.error(`ERROR: ${failure}`);
  process.exitCode = 1;
} else {
  console.log(`Environment is ready (Node.js ${process.versions.node}, FFmpeg available).`);
}
