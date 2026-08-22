import test from "node:test";
import assert from "node:assert/strict";
import {
  buildScenesFromPages,
  groupWordsIntoPages,
  parseSubtitlePayload,
  visibleCaptionCharacterCount,
} from "../src/captions.mjs";

test("parses MiniMax parallel word timestamp arrays", () => {
  const words = parseSubtitlePayload({
    data: {
      subtitle: {
        words: ["你", "好"],
        words_begin_time: [120, 420],
        words_end_time: [360, 680],
      },
    },
  });
  assert.deepEqual(words, [
    {text: "你", startMs: 120, endMs: 360},
    {text: "好", startMs: 420, endMs: 680},
  ]);
});

test("parses MiniMax timestamped_words with millisecond time fields", () => {
  const words = parseSubtitlePayload({
    text: "阿勒",
    time_begin: 0,
    time_end: 512,
    timestamped_words: [
      {word: "阿", time_begin: 42.67, time_end: 341.33},
      {word: "勒", time_begin: 341.33, time_end: 512},
    ],
  });
  assert.deepEqual(words, [
    {text: "阿", startMs: 43, endMs: 341},
    {text: "勒", startMs: 341, endMs: 512},
  ]);
});

test("parses second-based word objects and groups readable caption pages", () => {
  const words = parseSubtitlePayload([
    {word: "Hello", start: 0.2, end: 0.5},
    {word: "world", start: 0.6, end: 1.0},
  ]);
  assert.deepEqual(words[0], {text: "Hello", startMs: 200, endMs: 500});
  assert.equal(groupWordsIntoPages(words)[0].text, "Hello world");
});

test("keeps each punctuated sentence on one caption page", () => {
  const words = [
    {text: "这是", startMs: 0, endMs: 300},
    {text: "完整", startMs: 300, endMs: 600},
    {text: "句子", startMs: 600, endMs: 900},
    {text: "。", startMs: 900, endMs: 1000},
    {text: "下一句", startMs: 1100, endMs: 1500},
    {text: "。", startMs: 1500, endMs: 1600},
  ];
  const pages = groupWordsIntoPages(words, {maxChars: 12, sentencePerPage: true});
  assert.deepEqual(pages.map((page) => page.text), ["这是完整句子。", "下一句。"]);
});

test("enforces the visible-character limit even in sentence-per-page mode", () => {
  const words = Array.from("这是一条很长的字幕，需要在逗号处拆开。", (text, index) => ({
    text,
    startMs: index * 100,
    endMs: (index + 1) * 100,
  }));
  const pages = groupWordsIntoPages(words, {maxChars: 10, sentencePerPage: true});
  assert.deepEqual(pages.map((page) => page.text), ["这是一条很长的字幕，", "需要在逗号处拆开。"]);
  assert.ok(pages.every((page) => visibleCaptionCharacterCount(page.text) <= 10));
});

test("uses Chinese word boundaries instead of splitting a word at the hard limit", () => {
  const words = Array.from("而是有人愿意认真接住另一个人的沉默。", (text, index) => ({
    text,
    startMs: index * 100,
    endMs: (index + 1) * 100,
  }));
  const pages = groupWordsIntoPages(words, {maxChars: 16, sentencePerPage: true});
  assert.equal(pages.map((page) => page.text).join(""), "而是有人愿意认真接住另一个人的沉默。");
  assert.ok(pages.every((page) => visibleCaptionCharacterCount(page.text) >= 6));
});

test("plans slow literary scenes with an overlap on alternating tracks", () => {
  const pages = [
    {text: "第一句", startMs: 0, endMs: 4000},
    {text: "第二句", startMs: 4200, endMs: 8200},
    {text: "第三句", startMs: 8400, endMs: 12400},
  ];
  const scenes = buildScenesFromPages(pages, {targetMs: 7000, maxMs: 9000, transitionMs: 600});
  assert.equal(scenes.length, 2);
  assert.equal(scenes[0].endMs - scenes[1].startMs, 600);
  assert.deepEqual(scenes.map((scene) => scene.trackIndex), [0, 1]);
});
