import test from "node:test";
import assert from "node:assert/strict";
import {semanticHtmlHash} from "../src/html-hash.mjs";

test("ignores Studio element ids, formatting, and attribute order", () => {
  const generated = `<!doctype html><html><body><div id="root" class="clip"><img src="a.jpg" /></div></body></html>`;
  const studio = `<!DOCTYPE html>
    <html><head></head><body>
      <div data-hf-id="hf-abcd" class="clip" id="root"><img data-hf-id="hf-efgh" src="a.jpg"></div>
    </body></html>`;
  assert.equal(semanticHtmlHash(studio), semanticHtmlHash(generated));
});

test("detects a meaningful generated HTML change", () => {
  const original = `<!doctype html><html><body><div id="title">原文</div></body></html>`;
  const edited = `<!doctype html><html><body><div id="title">被修改</div></body></html>`;
  assert.notEqual(semanticHtmlHash(edited), semanticHtmlHash(original));
});
