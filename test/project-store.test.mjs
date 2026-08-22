import test from "node:test";
import assert from "node:assert/strict";
import {DEFAULT_FORBIDDEN_NARRATION_PHRASES} from "../src/copy.mjs";
import {splitProject} from "../src/project-store.mjs";

test("keeps default forbidden phrases out of the human episode config", () => {
  const {episode} = splitProject({
    version: 1,
    copyRules: {forbiddenPhrases: DEFAULT_FORBIDDEN_NARRATION_PHRASES},
    captions: {words: [], pages: []},
    scenes: [],
  });
  assert.equal("forbiddenPhrases" in episode.copyRules, false);
});

test("preserves a custom forbidden phrase override", () => {
  const {episode} = splitProject({
    version: 1,
    copyRules: {forbiddenPhrases: ["自定义词"]},
    captions: {words: [], pages: []},
    scenes: [],
  });
  assert.deepEqual(episode.copyRules.forbiddenPhrases, ["自定义词"]);
});
