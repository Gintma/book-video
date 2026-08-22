import {readFile} from "node:fs/promises";
import path from "node:path";
import {ENGINE_VERSION} from "./build-state.mjs";
import {sha256} from "./hash.mjs";

export async function voiceInputHash(root, project) {
  const script = await readFile(path.resolve(root, project.script || "input/script.txt"), "utf8");
  return sha256({
    engineVersion: ENGINE_VERSION,
    script,
    voice: project.voice,
    narrationPath: project.audio.narration,
    copyRules: project.copyRules,
  });
}

export function planInputHash(project) {
  return sha256({
    engineVersion: ENGINE_VERSION,
    words: project.captions.words,
    sentencePerPage: project.captions.sentencePerPage,
    maxCharactersPerPage: project.captions.maxCharactersPerPage,
    transitionMs: project.literary.transitionMs,
  });
}

export function imageOrientation(project) {
  return project.format.width > project.format.height ? "landscape" : "portrait";
}

export function imageInputHash(project, scene) {
  return sha256({
    engineVersion: ENGINE_VERSION,
    query: scene.searchQuery || scene.caption,
    orientation: imageOrientation(project),
  });
}

export function compositionInputHash(project) {
  return sha256({engineVersion: ENGINE_VERSION, project});
}
