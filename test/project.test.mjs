import test from "node:test";
import assert from "node:assert/strict";
import {validateProject, withDefaults} from "../src/project.mjs";

test("infers the vertical preset for legacy 1080x1920 manifests", () => {
  const project = withDefaults({format: {width: 1080, height: 1920, fps: 30}});
  assert.equal(project.format.preset, "vertical-9x16");
});

test("rejects dimensions that conflict with the selected preset", () => {
  const {errors} = validateProject({
    format: {preset: "vertical-9x16", width: 1920, height: 1080, fps: 30},
  });
  assert.ok(errors.some((error) => error.includes("must match vertical-9x16")));
});

test("accepts the implemented landscape preset", () => {
  const {errors} = validateProject({
    format: {preset: "landscape-16x9", width: 1920, height: 1080, fps: 30},
  });
  assert.equal(errors.length, 0);
});

test("accepts the dedicated 3:4 portrait preset", () => {
  const {project, errors} = validateProject({
    format: {preset: "portrait-3x4", width: 1080, height: 1440, fps: 30},
  });
  assert.equal(errors.length, 0);
  assert.equal(project.captions.maxCharactersPerPage, 16);
});

test("keeps remaining reserved presets unavailable until their layouts are implemented", () => {
  const {errors} = validateProject({
    format: {preset: "square-1x1", width: 1080, height: 1080, fps: 30},
  });
  assert.ok(errors.some((error) => error.includes("not implemented yet")));
});

test("uses format-specific hard caption limits", () => {
  const vertical = withDefaults({format: {preset: "vertical-9x16", width: 1080, height: 1920}});
  const landscape = withDefaults({format: {preset: "landscape-16x9", width: 1920, height: 1080}});
  const portrait = withDefaults({format: {preset: "portrait-3x4", width: 1080, height: 1440}});
  assert.equal(vertical.captions.maxCharactersPerPage, 16);
  assert.equal(portrait.captions.maxCharactersPerPage, 16);
  assert.equal(landscape.captions.maxCharactersPerPage, 28);
});

test("slows only the final montage cover by default", () => {
  const project = withDefaults({});
  assert.equal(project.literary.coverTimingMode, "last-slow");
});

test("uses the approved BGM mix level by default", () => {
  const project = withDefaults({});
  assert.equal(project.audio.bgmVolume, 0.16);
});

test("rejects the removed final-two-slow montage mode", () => {
  const {errors} = validateProject({literary: {coverTimingMode: "last-two-slow"}});
  assert.ok(errors.some((error) => error.includes("coverTimingMode")));
});

test("rejects caption pages that would require font shrinking", () => {
  const {errors} = validateProject({
    captions: {
      maxCharactersPerPage: 8,
      maxTranslationCharactersPerPage: 20,
      pages: [{text: "这条字幕超过八个可见字符", translation: "This translation is much too long"}],
    },
  });
  assert.ok(errors.some((error) => error.includes("text has")));
  assert.ok(errors.some((error) => error.includes("translation has")));
});
