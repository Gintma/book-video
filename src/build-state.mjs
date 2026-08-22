import path from "node:path";
import {readJson, writeJson} from "./io.mjs";

export const ENGINE_VERSION = "0.2.0";
export const BUILD_STATE_FILE = "data/generated/build.json";

export async function loadBuildState(root = process.cwd()) {
  try {
    return await readJson(path.resolve(root, BUILD_STATE_FILE));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return {version: 1, engineVersion: ENGINE_VERSION, stages: {}};
  }
}

export async function recordBuildStage(root, stage, details) {
  const state = await loadBuildState(root);
  state.version = 1;
  state.engineVersion = ENGINE_VERSION;
  state.stages = {...state.stages, [stage]: details};
  await writeJson(path.resolve(root, BUILD_STATE_FILE), state);
  return state;
}

export function stageTimer() {
  const startedAt = Date.now();
  return {
    startedAt,
    finish(extra = {}) {
      return {
        ...extra,
        durationMs: Date.now() - startedAt,
        completedAt: new Date().toISOString(),
      };
    },
  };
}
