import test from "node:test";
import assert from "node:assert/strict";
import {validateNarrationCopy} from "../src/copy.mjs";
import {withDefaults} from "../src/project.mjs";

const project = withDefaults({title: "我的阿勒泰", literary: {author: "李娟"}});

test("accepts a hook followed by the required title announcement", () => {
  assert.deepEqual(
    validateNarrationCopy(
      project,
      "这是我听过关于生活最好的一段话。今天分享《我的阿勒泰》。真正动人的，是认真生活时依然保有温柔。",
    ),
    [],
  );
});

test("accepts the title announcement with 的是", () => {
  assert.deepEqual(
    validateNarrationCopy(
      project,
      "这是我听过关于边界最好的一段话。今天分享的是《我的阿勒泰》。真正动人的，是认真生活时依然保有温柔。",
    ),
    [],
  );
});

test("rejects a missing title announcement", () => {
  const errors = validateNarrationCopy(project, "这是一个钩子。今天想把它分享给你。生活依然温柔。");
  assert.ok(errors.some((error) => error.includes("second sentence")));
});

test("rejects title outside the announcement, author, and reading prompts", () => {
  const errors = validateNarrationCopy(
    project,
    "这是一个钩子。今天分享《我的阿勒泰》。李娟在《我的阿勒泰》书中写道，愿我们读完这本书。",
  );
  assert.ok(errors.some((error) => error.includes("only appear")));
  assert.ok(errors.some((error) => error.includes("author")));
  assert.ok(errors.some((error) => error.includes("这本书")));
  assert.ok(errors.some((error) => error.includes("书中")));
  assert.ok(errors.some((error) => error.includes("读完")));
});
