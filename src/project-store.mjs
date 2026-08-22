import {access} from "node:fs/promises";
import path from "node:path";
import {DEFAULT_FORBIDDEN_NARRATION_PHRASES} from "./copy.mjs";
import {readJson, writeJson} from "./io.mjs";

export const COMPILED_PROJECT_FILE = "data/project.json";
export const EPISODE_FILE = "data/episode.json";
export const GENERATED_WORDS_FILE = "data/generated/words.json";
export const GENERATED_CAPTIONS_FILE = "data/generated/captions.json";
export const GENERATED_SCENES_FILE = "data/generated/scenes.json";

async function exists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function readOptionalJson(filePath, fallback) {
  try {
    return await readJson(filePath);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return fallback;
  }
}

function defaultSlug(value) {
  const slug = String(value ?? "").trim().toLowerCase();
  return /^[a-z0-9][a-z0-9-]*$/.test(slug) ? slug : "episode";
}

function sameStringArray(left, right) {
  return Array.isArray(left) &&
    left.length === right.length &&
    left.every((value, index) => value === right[index]);
}

export function splitProject(project, {slug} = {}) {
  const episode = structuredClone(project);
  const words = episode.captions?.words ?? [];
  const pages = episode.captions?.pages ?? [];
  const scenes = episode.scenes ?? [];
  const narrationDurationMs = episode.audio?.narrationDurationMs ?? null;

  episode.slug = defaultSlug(slug ?? episode.slug);
  episode.script = episode.script || "input/script.txt";
  episode.captions = {...(episode.captions ?? {})};
  delete episode.captions.words;
  delete episode.captions.pages;
  delete episode.scenes;
  if (episode.audio) delete episode.audio.narrationDurationMs;
  if (sameStringArray(episode.copyRules?.forbiddenPhrases, DEFAULT_FORBIDDEN_NARRATION_PHRASES)) {
    delete episode.copyRules.forbiddenPhrases;
  }

  return {
    episode,
    words: {version: 1, narrationDurationMs, words},
    captions: {version: 1, pages},
    scenes: {version: 1, scenes},
  };
}

export function mergeProject({episode, words, captions, scenes}) {
  return {
    ...episode,
    audio: {
      ...(episode.audio ?? {}),
      narrationDurationMs: words.narrationDurationMs ?? null,
    },
    captions: {
      ...(episode.captions ?? {}),
      words: words.words ?? [],
      pages: captions.pages ?? [],
    },
    scenes: scenes.scenes ?? [],
  };
}

function usesSplitStore(root, projectFile) {
  return path.resolve(root, projectFile ?? COMPILED_PROJECT_FILE) === path.resolve(root, COMPILED_PROJECT_FILE);
}

export async function loadProjectState({
  root = process.cwd(),
  projectFile = COMPILED_PROJECT_FILE,
} = {}) {
  const absoluteProject = path.resolve(root, projectFile);
  const absoluteEpisode = path.resolve(root, EPISODE_FILE);
  if (!usesSplitStore(root, projectFile) || !(await exists(absoluteEpisode))) {
    return readJson(absoluteProject);
  }

  return mergeProject({
    episode: await readJson(absoluteEpisode),
    words: await readOptionalJson(path.resolve(root, GENERATED_WORDS_FILE), {words: []}),
    captions: await readOptionalJson(path.resolve(root, GENERATED_CAPTIONS_FILE), {pages: []}),
    scenes: await readOptionalJson(path.resolve(root, GENERATED_SCENES_FILE), {scenes: []}),
  });
}

export async function saveProjectState({
  root = process.cwd(),
  project,
  projectFile = COMPILED_PROJECT_FILE,
  slug,
} = {}) {
  if (!usesSplitStore(root, projectFile)) {
    await writeJson(path.resolve(root, projectFile), project);
    return project;
  }

  const split = splitProject(project, {slug});
  await Promise.all([
    writeJson(path.resolve(root, EPISODE_FILE), split.episode),
    writeJson(path.resolve(root, GENERATED_WORDS_FILE), split.words),
    writeJson(path.resolve(root, GENERATED_CAPTIONS_FILE), split.captions),
    writeJson(path.resolve(root, GENERATED_SCENES_FILE), split.scenes),
    writeJson(path.resolve(root, COMPILED_PROJECT_FILE), mergeProject(split)),
  ]);
  return mergeProject(split);
}

export async function compileProjectState({root = process.cwd()} = {}) {
  const project = await loadProjectState({root});
  await writeJson(path.resolve(root, COMPILED_PROJECT_FILE), project);
  return project;
}

export async function hasEpisodeFile(root = process.cwd()) {
  return exists(path.resolve(root, EPISODE_FILE));
}
