import {access} from "node:fs/promises";
import path from "node:path";
import {parseArgs} from "../src/args.mjs";
import {loadBuildState, recordBuildStage, stageTimer} from "../src/build-state.mjs";
import {loadLocalEnv} from "../src/env.mjs";
import {writeJson} from "../src/io.mjs";
import {choosePhoto, downloadPhoto, sceneImagePath, searchPexels} from "../src/pexels.mjs";
import {withDefaults} from "../src/project.mjs";
import {loadProjectState, saveProjectState} from "../src/project-store.mjs";
import {imageInputHash, imageOrientation} from "../src/workflow-hash.mjs";

async function exists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function mapLimit(items, limit, callback) {
  const results = new Array(items.length);
  let nextIndex = 0;
  async function worker() {
    while (nextIndex < items.length) {
      const index = nextIndex;
      nextIndex += 1;
      results[index] = await callback(items[index], index);
    }
  }
  await Promise.all(Array.from({length: Math.min(limit, items.length)}, () => worker()));
  return results;
}

export async function fetchImages({root = process.cwd(), projectFile = "data/project.json", force = false} = {}) {
  await loadLocalEnv(root);
  const project = withDefaults(await loadProjectState({root, projectFile}));
  if (!project.scenes.length) throw new Error("No scenes found. Run npm run plan first.");

  const timer = stageTimer();
  const buildState = await loadBuildState(root);
  const previousScenes = buildState.stages?.images?.scenes ?? {};
  const orientation = imageOrientation(project);
  const sceneStates = {};
  const pending = [];
  for (const scene of project.scenes) {
    const inputHash = imageInputHash(project, scene);
    const hasImage = scene.image && await exists(path.resolve(root, scene.image));
    if (!force && hasImage && (!previousScenes[scene.id] || previousScenes[scene.id].inputHash === inputHash)) {
      sceneStates[scene.id] = {inputHash, output: scene.image, cached: true};
      continue;
    }
    pending.push({scene, inputHash});
  }

  const searchResults = await mapLimit(pending, 3, async ({scene, inputHash}) => ({
    scene,
    inputHash,
    result: await searchPexels(scene.searchQuery || scene.caption, {
      apiKey: process.env.PEXELS_API_KEY,
      orientation,
    }),
  }));
  const usedIds = new Set(project.scenes.map((scene) => scene.pexels?.id).filter(Boolean));
  const downloads = [];
  for (const {scene, inputHash, result} of searchResults) {
    const photo = choosePhoto(result.photos, usedIds);
    if (!photo) throw new Error(`No usable Pexels image found for scene ${scene.id}`);
    usedIds.add(photo.id);
    const localPath = sceneImagePath(scene.id);
    downloads.push(async () => {
      await downloadPhoto(photo, path.resolve(root, localPath));
      scene.image = localPath;
      scene.pexels = {
        id: photo.id,
        photographer: photo.photographer,
        photographerUrl: photo.photographer_url,
        sourceUrl: photo.url,
      };
      sceneStates[scene.id] = {inputHash, output: localPath, pexelsId: photo.id, cached: false};
      console.log(`${scene.id}: downloaded Pexels photo ${photo.id}`);
    });
  }
  await mapLimit(downloads, 3, (download) => download());
  const credits = project.scenes
    .filter((scene) => scene.pexels)
    .map((scene) => ({...scene.pexels, sceneId: scene.id}));
  await saveProjectState({root, project, projectFile});
  await writeJson(path.resolve(root, "data/credits.json"), {
    provider: "Pexels",
    providerUrl: "https://www.pexels.com",
    photos: credits,
  });
  await recordBuildStage(root, "images", timer.finish({
    orientation,
    downloaded: pending.length,
    cached: project.scenes.length - pending.length,
    scenes: sceneStates,
  }));
  return project;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = parseArgs();
  await fetchImages({projectFile: args.project || "data/project.json", force: Boolean(args.force)});
}
