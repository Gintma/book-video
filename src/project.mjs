import {visibleCaptionCharacterCount} from "./captions.mjs";
import {DEFAULT_FORBIDDEN_NARRATION_PHRASES} from "./copy.mjs";

const MOTIONS = new Set(["push-in", "pull-out", "pan-left", "pan-right"]);

export const FORMAT_PRESETS = {
  "vertical-9x16": {width: 1080, height: 1920},
  "portrait-3x4": {width: 1080, height: 1440},
  "feed-4x5": {width: 1080, height: 1350},
  "square-1x1": {width: 1080, height: 1080},
  "landscape-16x9": {width: 1920, height: 1080},
};

const IMPLEMENTED_FORMAT_PRESETS = new Set([
  "vertical-9x16",
  "portrait-3x4",
  "landscape-16x9",
]);
const CAPTION_PRESETS = {
  "vertical-9x16": {maxCharactersPerPage: 16, maxTranslationCharactersPerPage: 52},
  "portrait-3x4": {maxCharactersPerPage: 16, maxTranslationCharactersPerPage: 52},
  "landscape-16x9": {maxCharactersPerPage: 28, maxTranslationCharactersPerPage: 86},
};
export const DEFAULT_PROJECT = {
  version: 1,
  slug: "episode",
  script: "input/script.txt",
  title: "图片短视频",
  format: {preset: "vertical-9x16", width: 1080, height: 1920, fps: 30},
  copyRules: {
    omitTitleAndAuthor: true,
    requireTitleAnnouncement: true,
    omitTitleOutsideAnnouncement: true,
    omitAuthor: true,
    forbiddenPhrases: DEFAULT_FORBIDDEN_NARRATION_PHRASES,
  },
  style: {
    background: "#0b0d0c",
    foreground: "#f4f1e8",
    accent: "#d9e3d6",
    secondary: "#8d9d92",
    captionBottom: 280,
  },
  literary: {
    author: "作者",
    signature: "书摘",
    introLine: "在安静里，听见自己",
    introKeyword: "独处",
    introVideo: "",
    rippleTexture: "",
    introVideoWord: "",
    introVideoWordLeft: "",
    introVideoWordRight: "",
    coverImages: [],
    coverTimingMode: "last-slow",
    introDurationMs: 4600,
    transitionMs: 600,
    showTranslation: true,
  },
  voice: {
    model: "speech-2.8-hd",
    voiceId: "moss_audio_2c31c6fb-84ef-11f1-85f5-ee6191b6ca6b",
    speed: 1,
    volume: 1,
    pitch: 0,
    emotion: "neutral",
  },
  audio: {
    narration: "assets/audio/narration.mp3",
    narrationDurationMs: null,
    bgm: "input/bgm.mp3",
    bgmVolume: 0.16,
    waterDrop: "",
    waterDropDurationMs: null,
    waterDropVolume: 0.25,
    coverSwitch: "",
    coverSwitchDurationMs: null,
    coverSwitchVolume: 0.25,
  },
  captions: {
    words: [],
    pages: [],
    sentencePerPage: true,
    stripPunctuation: true,
    singleLine: true,
    maxCharactersPerPage: 16,
    maxTranslationCharactersPerPage: 52,
  },
  scenes: [],
};

export function withDefaults(project) {
  const inputFormat = project.format ?? {};
  const inferredPreset = Object.entries(FORMAT_PRESETS)
    .find(([, geometry]) => geometry.width === inputFormat.width && geometry.height === inputFormat.height)?.[0];
  const preset = inputFormat.preset ?? inferredPreset ?? DEFAULT_PROJECT.format.preset;
  const presetGeometry = FORMAT_PRESETS[preset] ?? {};
  const captionPreset = CAPTION_PRESETS[preset] ?? CAPTION_PRESETS[DEFAULT_PROJECT.format.preset];
  return {
    ...DEFAULT_PROJECT,
    ...project,
    format: {...DEFAULT_PROJECT.format, ...presetGeometry, ...inputFormat, preset},
    copyRules: {
      ...DEFAULT_PROJECT.copyRules,
      ...project.copyRules,
      forbiddenPhrases: project.copyRules?.forbiddenPhrases ?? DEFAULT_PROJECT.copyRules.forbiddenPhrases,
    },
    style: {...DEFAULT_PROJECT.style, ...project.style},
    literary: {...DEFAULT_PROJECT.literary, ...project.literary},
    voice: {...DEFAULT_PROJECT.voice, ...project.voice},
    audio: {...DEFAULT_PROJECT.audio, ...project.audio},
    captions: {...DEFAULT_PROJECT.captions, ...captionPreset, ...project.captions},
    scenes: project.scenes ?? [],
  };
}

function isHexColor(value) {
  return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
}

export function validateProject(input, {requireAssets = false} = {}) {
  const project = withDefaults(input);
  const errors = [];
  const {preset, width, height, fps} = project.format;

  if (project.version !== 1) errors.push("version must be 1");
  const presetGeometry = FORMAT_PRESETS[preset];
  if (!presetGeometry) {
    errors.push(`format.preset is not recognized: ${preset}`);
  } else {
    if (!IMPLEMENTED_FORMAT_PRESETS.has(preset)) {
      errors.push(`format.preset is not implemented yet: ${preset}`);
    }
    if (width !== presetGeometry.width || height !== presetGeometry.height) {
      errors.push(
        `format dimensions must match ${preset}: ${presetGeometry.width}x${presetGeometry.height}`,
      );
    }
  }
  if (!Number.isInteger(fps) || fps < 24 || fps > 60) {
    errors.push("format.fps must be an integer between 24 and 60");
  }
  if (typeof project.copyRules.omitTitleAndAuthor !== "boolean") {
    errors.push("copyRules.omitTitleAndAuthor must be a boolean");
  }
  for (const key of ["requireTitleAnnouncement", "omitTitleOutsideAnnouncement", "omitAuthor"]) {
    if (typeof project.copyRules[key] !== "boolean") errors.push(`copyRules.${key} must be a boolean`);
  }
  if (
    !Array.isArray(project.copyRules.forbiddenPhrases) ||
    project.copyRules.forbiddenPhrases.some((phrase) => typeof phrase !== "string" || !phrase.trim())
  ) {
    errors.push("copyRules.forbiddenPhrases must contain non-empty strings");
  }
  for (const key of ["sentencePerPage", "stripPunctuation", "singleLine"]) {
    if (typeof project.captions[key] !== "boolean") errors.push(`captions.${key} must be a boolean`);
  }
  for (const [key, minimum, maximum] of [
    ["maxCharactersPerPage", 8, 40],
    ["maxTranslationCharactersPerPage", 20, 120],
  ]) {
    const value = project.captions[key];
    if (!Number.isInteger(value) || value < minimum || value > maximum) {
      errors.push(`captions.${key} must be an integer between ${minimum} and ${maximum}`);
    }
  }
  for (const key of ["background", "foreground", "accent", "secondary"]) {
    if (!isHexColor(project.style[key])) errors.push(`style.${key} must be #RRGGBB`);
  }
  if (
    !Number.isFinite(project.literary.introDurationMs) ||
    project.literary.introDurationMs < 0 ||
    project.literary.introDurationMs > 15000
  ) {
    errors.push("literary.introDurationMs must be between 0 and 15000");
  }
  if (
    !Number.isFinite(project.literary.transitionMs) ||
    project.literary.transitionMs < 0 ||
    project.literary.transitionMs > 2000
  ) {
    errors.push("literary.transitionMs must be between 0 and 2000");
  }
  if (!Array.isArray(project.literary.coverImages)) {
    errors.push("literary.coverImages must be an array");
  } else if (project.literary.coverImages.some((image) => typeof image !== "string" || !image)) {
    errors.push("literary.coverImages must contain non-empty paths");
  }
  if (!["last-slow", "power"].includes(project.literary.coverTimingMode)) {
    errors.push("literary.coverTimingMode must be last-slow or power");
  }
  if (
    typeof project.audio.bgmVolume !== "number" ||
    project.audio.bgmVolume < 0 ||
    project.audio.bgmVolume > 1
  ) {
    errors.push("audio.bgmVolume must be between 0 and 1");
  }
  if (
    project.audio.narrationDurationMs !== null &&
    (!Number.isFinite(project.audio.narrationDurationMs) || project.audio.narrationDurationMs <= 0)
  ) {
    errors.push("audio.narrationDurationMs must be a positive number or null");
  }
  if (
    project.audio.waterDropDurationMs !== null &&
    (!Number.isFinite(project.audio.waterDropDurationMs) || project.audio.waterDropDurationMs <= 0)
  ) {
    errors.push("audio.waterDropDurationMs must be a positive number or null");
  }
  if (
    typeof project.audio.waterDropVolume !== "number" ||
    project.audio.waterDropVolume < 0 ||
    project.audio.waterDropVolume > 1
  ) {
    errors.push("audio.waterDropVolume must be between 0 and 1");
  }
  if (
    project.audio.coverSwitchDurationMs !== null &&
    (!Number.isFinite(project.audio.coverSwitchDurationMs) || project.audio.coverSwitchDurationMs <= 0)
  ) {
    errors.push("audio.coverSwitchDurationMs must be a positive number or null");
  }
  if (
    typeof project.audio.coverSwitchVolume !== "number" ||
    project.audio.coverSwitchVolume < 0 ||
    project.audio.coverSwitchVolume > 1
  ) {
    errors.push("audio.coverSwitchVolume must be between 0 and 1");
  }

  const previousEndByTrack = new Map();
  for (const [index, scene] of project.scenes.entries()) {
    const label = `scenes[${index}]`;
    if (!scene.id) errors.push(`${label}.id is required`);
    if (!Number.isFinite(scene.startMs) || !Number.isFinite(scene.endMs)) {
      errors.push(`${label} needs numeric startMs and endMs`);
      continue;
    }
    const trackIndex = Number.isInteger(scene.trackIndex) ? scene.trackIndex : index % 2;
    const previousTrackEnd = previousEndByTrack.get(trackIndex) ?? 0;
    if (scene.startMs < previousTrackEnd) errors.push(`${label} overlaps another scene on track ${trackIndex}`);
    if (scene.endMs <= scene.startMs) errors.push(`${label}.endMs must be after startMs`);
    if (!MOTIONS.has(scene.motion)) errors.push(`${label}.motion is not supported`);
    if (requireAssets && !scene.image) errors.push(`${label}.image is required`);
    previousEndByTrack.set(trackIndex, scene.endMs);
  }

  let previousWordEnd = 0;
  for (const [index, word] of project.captions.words.entries()) {
    const label = `captions.words[${index}]`;
    if (typeof word.text !== "string" || !word.text) errors.push(`${label}.text is required`);
    if (!Number.isFinite(word.startMs) || !Number.isFinite(word.endMs)) {
      errors.push(`${label} needs numeric startMs and endMs`);
      continue;
    }
    if (word.startMs < previousWordEnd) errors.push(`${label} overlaps the previous word`);
    if (word.endMs <= word.startMs) errors.push(`${label}.endMs must be after startMs`);
    previousWordEnd = word.endMs;
  }

  for (const [index, page] of project.captions.pages.entries()) {
    const label = `captions.pages[${index}]`;
    const characterCount = visibleCaptionCharacterCount(page.text);
    if (characterCount > project.captions.maxCharactersPerPage) {
      errors.push(
        `${label}.text has ${characterCount} visible characters; maximum is ${project.captions.maxCharactersPerPage}`,
      );
    }
    if (page.translation) {
      const translationCount = visibleCaptionCharacterCount(page.translation);
      if (translationCount > project.captions.maxTranslationCharactersPerPage) {
        errors.push(
          `${label}.translation has ${translationCount} visible characters; maximum is ${project.captions.maxTranslationCharactersPerPage}`,
        );
      }
    }
  }

  return {project, errors};
}

export function projectDurationMs(project) {
  const values = [
    ...project.scenes.map((scene) => scene.endMs),
    ...project.captions.words.map((word) => word.endMs),
    ...project.captions.pages.map((page) => page.endMs),
  ].filter(Number.isFinite);
  return Math.max(1000, ...values);
}
