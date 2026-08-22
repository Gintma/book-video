import {access} from "node:fs/promises";
import path from "node:path";
import {parseArgs} from "../src/args.mjs";
import {recordBuildStage} from "../src/build-state.mjs";
import {readJson} from "../src/io.mjs";
import {saveProjectState} from "../src/project-store.mjs";
import {imageInputHash, imageOrientation, planInputHash, voiceInputHash} from "../src/workflow-hash.mjs";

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
const legacy = await readJson(path.resolve(root, args.project || "data/project.json"));
const project = await saveProjectState({root, project: legacy, slug: args.slug});
const completedAt = new Date().toISOString();

if (project.captions.words.length && await exists(path.resolve(root, project.audio.narration))) {
  await recordBuildStage(root, "voice", {
    inputHash: await voiceInputHash(root, project),
    output: project.audio.narration,
    wordCount: project.captions.words.length,
    narrationDurationMs: project.audio.narrationDurationMs,
    durationMs: 0,
    completedAt,
    adopted: true,
  });
}
if (project.captions.pages.length && project.scenes.length) {
  await recordBuildStage(root, "plan", {
    inputHash: planInputHash(project),
    pageCount: project.captions.pages.length,
    sceneCount: project.scenes.length,
    durationMs: 0,
    completedAt,
    adopted: true,
  });
}
const sceneStates = {};
for (const scene of project.scenes) {
  if (!scene.image || !(await exists(path.resolve(root, scene.image)))) continue;
  sceneStates[scene.id] = {
    inputHash: imageInputHash(project, scene),
    output: scene.image,
    ...(scene.pexels?.id ? {pexelsId: scene.pexels.id} : {}),
    cached: true,
  };
}
if (Object.keys(sceneStates).length) {
  await recordBuildStage(root, "images", {
    orientation: imageOrientation(project),
    downloaded: 0,
    cached: Object.keys(sceneStates).length,
    scenes: sceneStates,
    durationMs: 0,
    completedAt,
    adopted: true,
  });
}
console.log(`Migrated ${project.title} to data/episode.json + data/generated/* (slug=${project.slug}).`);
