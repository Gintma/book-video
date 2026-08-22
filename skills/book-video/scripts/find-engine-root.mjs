import {access, realpath} from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";

async function isEngineRoot(candidate) {
  try {
    await access(path.join(candidate, "package.json"));
    await access(path.join(candidate, "src/project.mjs"));
    await access(path.join(candidate, "hyperframes.json"));
    return true;
  } catch {
    return false;
  }
}

const candidates = [];
if (process.env.BOOK_VIDEO_PROJECT_ROOT) candidates.push(path.resolve(process.env.BOOK_VIDEO_PROJECT_ROOT));

const scriptDirectory = await realpath(path.dirname(fileURLToPath(import.meta.url)));
candidates.push(path.resolve(scriptDirectory, "../../.."));

let current = process.cwd();
while (true) {
  candidates.push(current);
  const parent = path.dirname(current);
  if (parent === current) break;
  current = parent;
}

for (const candidate of [...new Set(candidates)]) {
  if (await isEngineRoot(candidate)) {
    console.log(await realpath(candidate));
    process.exit(0);
  }
}

console.error("BookVideo engine not found. Run npm run install:skill from the repository or set BOOK_VIDEO_PROJECT_ROOT.");
process.exit(1);
