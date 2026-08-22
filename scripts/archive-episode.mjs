import {access, cp, mkdir} from "node:fs/promises";
import path from "node:path";
import {parseArgs} from "../src/args.mjs";
import {writeJson} from "../src/io.mjs";
import {loadProjectState} from "../src/project-store.mjs";

async function exists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

const root = process.cwd();
const args = parseArgs();
const project = await loadProjectState({root});
const slug = String(args.slug ?? project.slug ?? "").trim();
if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) throw new Error("Pass a lowercase episode slug.");
const archiveRoot = path.resolve(root, String(args["archive-root"] ?? "../book-video-episodes"));
if (archiveRoot === root || archiveRoot.startsWith(`${root}${path.sep}`)) {
  throw new Error("Archive root must be outside the active HyperFrames project.");
}
const destination = path.join(archiveRoot, slug);
if (await exists(destination)) throw new Error(`Archive already exists: ${destination}`);

const baseFiles = [
  "index.html", "hyperframes.json", "data/episode.json", "data/project.json", "data/credits.json",
  "data/generated/words.json", "data/generated/captions.json", "data/generated/scenes.json",
  "data/generated/build.json", "input/script.txt", "compositions/captions.html",
  "compositions/ripple-waves.html", "assets/vendor/gsap.min.js",
  "assets/fonts/noto-sans-sc-variable.ttf", "assets/fonts/noto-serif-sc-variable.ttf",
  "assets/fonts/weibei-sc-bold.otf", "assets/fonts/LICENSE-NotoSansSC.txt",
  "assets/fonts/LICENSE-NotoSerifSC.txt",
];
const mediaFiles = new Set([
  project.literary?.introVideo,
  project.literary?.rippleTexture,
  ...(project.literary?.coverImages ?? []),
  ...Object.values(project.audio ?? {}).filter((value) => typeof value === "string"),
  ...(project.scenes ?? []).map((scene) => scene.image),
].filter(Boolean));
const defaultVideo = `exports/${slug}-${project.format.preset}.mp4`;
const video = String(args.video || (await exists(path.resolve(root, defaultVideo)) ? defaultVideo : "exports/video.mp4"));
if (await exists(path.resolve(root, video))) {
  mediaFiles.add(video);
  if (await exists(path.resolve(root, `${video}.verify.json`))) mediaFiles.add(`${video}.verify.json`);
}

await mkdir(destination, {recursive: true});
const copiedFiles = [];
for (const relativePath of [...baseFiles, ...mediaFiles]) {
  const source = path.resolve(root, relativePath);
  if (source !== root && !source.startsWith(`${root}${path.sep}`)) throw new Error(`Path escapes project: ${relativePath}`);
  if (!(await exists(source))) continue;
  const target = path.join(destination, relativePath);
  await mkdir(path.dirname(target), {recursive: true});
  await cp(source, target);
  copiedFiles.push(relativePath);
}
await writeJson(path.join(destination, "package.json"), {
  private: true,
  type: "module",
  scripts: {dev: "npx --yes hyperframes@0.7.72 preview", render: `npx --yes hyperframes@0.7.72 render --quality high --output ${defaultVideo}`},
});
await writeJson(path.join(destination, "episode.json"), {
  version: 1,
  template: "book-excerpt-v1",
  slug,
  title: project.title,
  author: project.literary?.author ?? "",
  format: project.format,
  composition: "index.html",
  finalVideo: copiedFiles.includes(video) ? video : null,
  copiedFiles,
});
console.log(`Archived ${copiedFiles.length} paths to ${destination}`);
