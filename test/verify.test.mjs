import test from "node:test";
import assert from "node:assert/strict";
import {validateOutputReport} from "../src/verify.mjs";

const project = {
  format: {width: 1080, height: 1440, fps: 30},
  scenes: [{endMs: 10000}],
  captions: {
    words: [{endMs: 9700}],
    pages: [{endMs: 9800}],
  },
};

function outputProbe({duration = 10, width = 1080, height = 1440, audio = true} = {}) {
  return {
    streams: [
      {codec_type: "video", width, height, avg_frame_rate: "30/1"},
      ...(audio ? [{codec_type: "audio"}] : []),
    ],
    format: {duration: String(duration)},
  };
}

test("accepts a complete rendered video", () => {
  const report = validateOutputReport({
    project,
    outputProbe: outputProbe(),
    narrationProbe: {format: {duration: "9.8"}},
    rootDuration: 10,
    narrationSlotDuration: 10,
  });
  assert.equal(report.ok, true);
});

test("rejects a truncated narration slot and missing audio stream", () => {
  const report = validateOutputReport({
    project,
    outputProbe: outputProbe({audio: false}),
    narrationProbe: {format: {duration: "9.8"}},
    rootDuration: 10,
    narrationSlotDuration: 4.4,
  });
  assert.equal(report.ok, false);
  assert.ok(report.errors.some((error) => error.includes("no audio stream")));
  assert.ok(report.errors.some((error) => error.includes("before composition end")));
});

test("rejects the wrong output geometry", () => {
  const report = validateOutputReport({
    project,
    outputProbe: outputProbe({width: 1080, height: 1920}),
    narrationProbe: {format: {duration: "9.8"}},
    rootDuration: 10,
    narrationSlotDuration: 10,
  });
  assert.ok(report.errors.some((error) => error.includes("expected 1080x1440")));
});
