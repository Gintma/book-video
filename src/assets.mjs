import {readdir} from "node:fs/promises";
import path from "node:path";

const MEDIA_DIRECTORIES = ["assets/audio", "assets/images", "assets/video", "input"];
const ALWAYS_USED = new Set([
  "assets/fonts/LICENSE-NotoSansSC.txt",
  "assets/fonts/LICENSE-NotoSerifSC.txt",
  "assets/fonts/noto-sans-sc-variable.ttf",
  "assets/fonts/noto-serif-sc-variable.ttf",
  "assets/fonts/weibei-sc-bold.otf",
  "assets/vendor/gsap.min.js",
]);

function collectReferencedStrings(value, output) {
  if (typeof value === "string" && /^(?:assets|input)\//.test(value)) output.add(value);
  else if (Array.isArray(value)) value.forEach((item) => collectReferencedStrings(item, output));
  else if (value && typeof value === "object") {
    Object.values(value).forEach((item) => collectReferencedStrings(item, output));
  }
}

async function listFiles(directory) {
  const files = [];
  let entries;
  try {
    entries = await readdir(directory, {withFileTypes: true});
  } catch (error) {
    if (error.code === "ENOENT") return files;
    throw error;
  }
  for (const entry of entries) {
    const child = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...(await listFiles(child)));
    else files.push(child);
  }
  return files;
}

export async function auditProjectAssets({root = process.cwd(), project}) {
  const referenced = new Set(ALWAYS_USED);
  collectReferencedStrings(project, referenced);
  referenced.add(project.script || "input/script.txt");

  const files = [];
  for (const directory of MEDIA_DIRECTORIES) {
    files.push(...(await listFiles(path.resolve(root, directory))));
  }
  const relativeFiles = files
    .map((file) => path.relative(root, file).split(path.sep).join("/"))
    .filter((file) => !file.endsWith("/.gitkeep"));
  return {
    referenced: [...referenced].sort(),
    unreferenced: relativeFiles.filter((file) => !referenced.has(file)).sort(),
  };
}
