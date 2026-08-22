import {deflateSync} from "node:zlib";
import {mkdir, writeFile} from "node:fs/promises";
import path from "node:path";
import {groupWordsIntoPages, buildScenesFromPages} from "../src/captions.mjs";
import {saveProjectState} from "../src/project-store.mjs";
import {buildComposition} from "./build-composition.mjs";

const root = process.cwd();
const imageDirectory = path.join(root, "assets/images");
const audioDirectory = path.join(root, "assets/audio");
const inputDirectory = path.join(root, "input");
await mkdir(imageDirectory, {recursive: true});
await mkdir(audioDirectory, {recursive: true});
await mkdir(inputDirectory, {recursive: true});

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuffer = Buffer.from(type);
  const result = Buffer.alloc(12 + data.length);
  result.writeUInt32BE(data.length, 0);
  typeBuffer.copy(result, 4);
  data.copy(result, 8);
  result.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 8 + data.length);
  return result;
}

function makeLandscapePng(width, height, palette, variant) {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  const rowSize = width * 3 + 1;
  for (let y = 0; y < height; y += 1) {
    const vertical = y / Math.max(1, height - 1);
    raw[y * rowSize] = 0;
    for (let x = 0; x < width; x += 1) {
      const horizontal = x / Math.max(1, width - 1);
      const horizon = 0.56 + variant * 0.015;
      const ridge = horizon - 0.07 - Math.sin(horizontal * Math.PI * (2.2 + variant * 0.35)) * 0.045;
      const sunDistance = Math.hypot(horizontal - (0.72 - variant * 0.08), vertical - 0.22);
      const isGround = vertical > ridge;
      const mix = isGround
        ? Math.min(1, Math.max(0, (vertical - ridge) / Math.max(0.01, 1 - ridge)))
        : Math.min(1, Math.max(0, vertical / Math.max(0.01, ridge)));
      const colors = isGround ? [palette.groundTop, palette.groundBottom] : [palette.skyTop, palette.skyBottom];
      const offset = y * rowSize + 1 + x * 3;
      for (let channel = 0; channel < 3; channel += 1) {
        let value = colors[0][channel] * (1 - mix) + colors[1][channel] * mix;
        if (!isGround && sunDistance < 0.055) {
          const glow = 1 - sunDistance / 0.055;
          value = value * (1 - glow * 0.5) + palette.sun[channel] * glow * 0.5;
        }
        value += ((x * 17 + y * 31 + variant * 47) % 11) - 5;
        raw[offset + channel] = Math.round(Math.max(0, Math.min(255, value)));
      }

      const figureX = 0.48 + variant * 0.07;
      const figureTop = 0.69;
      const isHead = Math.hypot(horizontal - figureX, vertical - figureTop) < 0.007;
      const isBody = Math.abs(horizontal - figureX) < 0.006 && vertical > figureTop && vertical < figureTop + 0.055;
      if (isHead || isBody) {
        raw[offset] = 183;
        raw[offset + 1] = 66;
        raw[offset + 2] = 48;
      }
    }
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 2;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", header),
    pngChunk("IDAT", deflateSync(raw, {level: 9})),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function makeWav({durationSeconds, music = false}) {
  const sampleRate = 44100;
  const channels = 2;
  const sampleCount = Math.ceil(durationSeconds * sampleRate);
  const pcm = Buffer.alloc(sampleCount * channels * 2);
  for (let index = 0; index < sampleCount; index += 1) {
    const time = index / sampleRate;
    const fade = Math.min(1, time / 0.5, (durationSeconds - time) / 0.7);
    const wave = music
      ? (Math.sin(time * Math.PI * 2 * 196) * 0.18 + Math.sin(time * Math.PI * 2 * 293.66) * 0.1) * fade
      : 0;
    const sample = Math.round(Math.max(-1, Math.min(1, wave)) * 32767);
    pcm.writeInt16LE(sample, index * 4);
    pcm.writeInt16LE(sample, index * 4 + 2);
  }

  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * channels * 2, 28);
  header.writeUInt16LE(channels * 2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

const imagePalettes = [
  {skyTop: [55, 76, 71], skyBottom: [112, 132, 111], groundTop: [45, 79, 56], groundBottom: [18, 48, 35], sun: [215, 192, 145]},
  {skyTop: [62, 75, 82], skyBottom: [132, 145, 142], groundTop: [49, 75, 66], groundBottom: [21, 43, 39], sun: [223, 201, 155]},
  {skyTop: [91, 78, 69], skyBottom: [183, 151, 119], groundTop: [68, 83, 54], groundBottom: [26, 48, 35], sun: [235, 185, 119]},
  {skyTop: [46, 63, 67], skyBottom: [107, 125, 119], groundTop: [42, 69, 53], groundBottom: [17, 39, 32], sun: [205, 189, 151]},
];

for (let index = 0; index < imagePalettes.length; index += 1) {
  await writeFile(
    path.join(imageDirectory, `demo-${String(index + 1).padStart(2, "0")}.png`),
    makeLandscapePng(1080, 1920, imagePalettes[index], index),
  );
}

const wordTexts = [
  "真正", "的", "独处", "不是", "逃离", "人群", "而是", "在", "安静", "里",
  "重新", "认识", "自己", "当你", "不再", "害怕", "一个人", "世界", "也会", "慢下来",
];
const demoScript = "真正的独处不是逃离人群而是在安静里重新认识自己当你不再害怕一个人世界也会慢下来";
await writeFile(path.join(inputDirectory, "script.txt"), `${demoScript}\n`);
const words = wordTexts.map((text, index) => ({
  text,
  startMs: 420 + index * 850,
  endMs: 420 + index * 850 + 590,
}));
const translations = [
  "True solitude is not an escape.",
  "It is a quiet return to yourself.",
  "You begin to see what was always there.",
  "When being alone no longer frightens you,",
  "the whole world seems to slow down.",
];
const pages = groupWordsIntoPages(words, {maxChars: 11, maxDurationMs: 3400}).map((page, index) => ({
  ...page,
  translation: translations[index] ?? "A quiet moment with yourself.",
}));
const scenes = buildScenesFromPages(pages, {targetMs: 8200, maxMs: 10500, transitionMs: 600}).map((scene, index) => ({
  ...scene,
  searchQuery: ["solitary person green field cinematic", "misty mountain meadow cinematic", "quiet road countryside dusk", "calm forest landscape"][index % 4],
  image: `assets/images/demo-${String((index % 4) + 1).padStart(2, "0")}.png`,
}));
const durationSeconds = Math.ceil(Math.max(...words.map((word) => word.endMs)) / 1000 + 0.5);
await writeFile(path.join(audioDirectory, "demo-narration.wav"), makeWav({durationSeconds}));
await writeFile(path.join(audioDirectory, "demo-bgm.wav"), makeWav({durationSeconds, music: true}));

const project = {
  version: 1,
  slug: "demo",
  script: "input/script.txt",
  title: "在安静中看见自己",
  format: {preset: "vertical-9x16", width: 1080, height: 1920, fps: 30},
  copyRules: {
    omitTitleAndAuthor: true,
    requireTitleAnnouncement: false,
    omitTitleOutsideAnnouncement: true,
    omitAuthor: true,
  },
  style: {
    background: "#0b0d0c",
    foreground: "#f4f1e8",
    accent: "#d9e3d6",
    secondary: "#8d9d92",
    captionBottom: 280,
  },
  literary: {
    author: "示例作者",
    signature: "“页间” 书摘",
    introLine: "真正的独处\n不是逃离人群",
    introKeyword: "独处",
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
    narration: "assets/audio/demo-narration.wav",
    bgm: "assets/audio/demo-bgm.wav",
    bgmVolume: 0.16,
  },
  captions: {words, pages},
  scenes,
};

await saveProjectState({root, project});
await buildComposition({root});
console.log(`Created a ${durationSeconds}s demo with ${scenes.length} scenes and ${pages.length} caption pages.`);
