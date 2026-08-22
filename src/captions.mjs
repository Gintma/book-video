const TEXT_KEYS = ["text", "word", "token", "content"];
const START_KEYS = ["startMs", "start_ms", "begin_time", "start_time", "time_begin", "start"];
const END_KEYS = ["endMs", "end_ms", "end_time", "finish_time", "time_end", "end"];

function firstValue(object, keys) {
  for (const key of keys) {
    if (object?.[key] !== undefined) return [key, object[key]];
  }
  return [undefined, undefined];
}

function timeToMs(value, key) {
  const number = Number(value);
  if (!Number.isFinite(number)) return undefined;
  if (key === "start" || key === "end") return Math.round(number * 1000);
  return Math.round(number);
}

function normalizeWord(value) {
  const [textKey, rawText] = firstValue(value, TEXT_KEYS);
  const [startKey, rawStart] = firstValue(value, START_KEYS);
  const [endKey, rawEnd] = firstValue(value, END_KEYS);
  if (!textKey || startKey === undefined || endKey === undefined) return undefined;
  const text = String(rawText).trim();
  const startMs = timeToMs(rawStart, startKey);
  const endMs = timeToMs(rawEnd, endKey);
  if (!text || startMs === undefined || endMs === undefined || endMs <= startMs) return undefined;
  return {text, startMs, endMs};
}

function collectWords(node, output, visited = new Set()) {
  if (!node || typeof node !== "object" || visited.has(node)) return;
  visited.add(node);

  if (
    Array.isArray(node.words) &&
    Array.isArray(node.words_begin_time) &&
    Array.isArray(node.words_end_time)
  ) {
    for (let index = 0; index < node.words.length; index += 1) {
      const word = normalizeWord({
        text: node.words[index],
        begin_time: node.words_begin_time[index],
        end_time: node.words_end_time[index],
      });
      if (word) output.push(word);
    }
  }

  if (!Array.isArray(node) && !Array.isArray(node.timestamped_words)) {
    const word = normalizeWord(node);
    if (word) output.push(word);
  }

  for (const value of Array.isArray(node) ? node : Object.values(node)) {
    collectWords(value, output, visited);
  }
}

function parseTimedText(text) {
  const words = [];
  const blocks = text.trim().split(/\r?\n\s*\r?\n/);
  const timePattern = /(\d{2}):(\d{2}):(\d{2})[,.](\d{3})\s+-->\s+(\d{2}):(\d{2}):(\d{2})[,.](\d{3})/;
  for (const block of blocks) {
    const lines = block.split(/\r?\n/).filter(Boolean);
    const timingIndex = lines.findIndex((line) => timePattern.test(line));
    if (timingIndex < 0) continue;
    const match = lines[timingIndex].match(timePattern);
    const toMs = (offset) =>
      (((Number(match[offset]) * 60 + Number(match[offset + 1])) * 60 + Number(match[offset + 2])) *
        1000) +
      Number(match[offset + 3]);
    const cueText = lines.slice(timingIndex + 1).join(" ").replace(/<[^>]+>/g, "").trim();
    if (cueText) words.push({text: cueText, startMs: toMs(1), endMs: toMs(5)});
  }
  return words;
}

export function parseSubtitlePayload(payload) {
  if (typeof payload === "string") {
    try {
      return parseSubtitlePayload(JSON.parse(payload));
    } catch {
      return parseTimedText(payload);
    }
  }

  const candidates = [];
  collectWords(payload, candidates);
  const unique = new Map();
  for (const word of candidates) {
    unique.set(`${word.startMs}:${word.endMs}:${word.text}`, word);
  }
  return [...unique.values()].sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs);
}

function textLength(value) {
  return [...value].length;
}

export function visibleCaptionCharacterCount(value) {
  return textLength(String(value ?? "").replace(/[\p{P}\p{S}\s]/gu, ""));
}

function joinsWithoutSpace(left, right) {
  return /[\u3400-\u9fff]$/.test(left) || /^[\u3400-\u9fff，。！？；：、]/.test(right);
}

function joinTokens(tokens) {
  return tokens.reduce((result, token) => {
    if (!result) return token;
    return joinsWithoutSpace(result, token) ? `${result}${token}` : `${result} ${token}`;
  }, "");
}

const CHINESE_WORD_SEGMENTER = new Intl.Segmenter("zh-CN", {granularity: "word"});

function lastSemanticBreakIndex(items, maxChars) {
  const text = joinTokens(items.map((item) => item.text));
  const boundaries = new Set(
    [...CHINESE_WORD_SEGMENTER.segment(text)].map((segment) => segment.index + segment.segment.length),
  );
  const visibleLength = visibleCaptionCharacterCount(text);
  const minimumLength = Math.ceil(maxChars * 0.35);
  const targetLength = Math.ceil((visibleLength + 1) / 2);
  let bestIndex = -1;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (let index = 0; index < items.length - 1; index += 1) {
    const prefix = joinTokens(items.slice(0, index + 1).map((item) => item.text));
    const prefixLength = visibleCaptionCharacterCount(prefix);
    const distance = Math.abs(prefixLength - targetLength);
    if (
      prefixLength >= minimumLength &&
      prefixLength <= maxChars &&
      boundaries.has(prefix.length) &&
      distance < bestDistance
    ) {
      bestIndex = index;
      bestDistance = distance;
    }
  }
  return bestIndex;
}

export function groupWordsIntoPages(
  words,
  {maxChars = 18, maxDurationMs = 3800, sentencePerPage = false} = {},
) {
  const pages = [];
  let current = [];

  const flush = () => {
    if (!current.length) return;
    pages.push({
      id: `caption-${String(pages.length + 1).padStart(2, "0")}`,
      text: joinTokens(current.map((word) => word.text)),
      startMs: current[0].startMs,
      endMs: current.at(-1).endMs,
      wordIndexes: current.map((word) => word.index),
    });
    current = [];
  };

  words.forEach((word, index) => {
    const candidate = {...word, index};
    const gap = current.length ? word.startMs - current.at(-1).endMs : 0;
    const nextText = joinTokens([...current.map((item) => item.text), word.text]);
    const duration = current.length ? word.endMs - current[0].startMs : 0;
    const exceedsCharacterLimit = visibleCaptionCharacterCount(nextText) > maxChars;
    const exceedsDurationLimit = !sentencePerPage && duration > maxDurationMs;
    if (current.length && (gap > 700 || exceedsCharacterLimit || exceedsDurationLimit)) {
      const softBreakIndex = current.findLastIndex((item) => /[，,、：:；;]$/.test(item.text));
      const softBreakLength = softBreakIndex >= 0
        ? visibleCaptionCharacterCount(joinTokens(current.slice(0, softBreakIndex + 1).map((item) => item.text)))
        : 0;
      const semanticBreakIndex = lastSemanticBreakIndex(current, maxChars);
      const preferredBreakIndex = softBreakIndex >= 0 && softBreakLength >= Math.ceil(maxChars * 0.35)
        ? softBreakIndex
        : semanticBreakIndex;
      if (preferredBreakIndex >= 0) {
        const remainder = current.splice(preferredBreakIndex + 1);
        flush();
        current = remainder;
      } else {
        flush();
      }
    }
    const pendingText = joinTokens([...current.map((item) => item.text), word.text]);
    if (current.length && visibleCaptionCharacterCount(pendingText) > maxChars) {
      flush();
    }
    current.push(candidate);
    if (/[。！？!?；;]$/.test(word.text)) flush();
  });
  flush();
  return pages;
}

export function buildScenesFromPages(
  pages,
  {targetMs = 8500, maxMs = 11000, transitionMs = 600} = {},
) {
  if (!pages.length) return [];
  const groups = [];
  let group = [];

  for (const page of pages) {
    const proposedDuration = group.length ? page.endMs - group[0].startMs : 0;
    if (group.length && proposedDuration > maxMs) {
      groups.push(group);
      group = [];
    }
    group.push(page);
    if (page.endMs - group[0].startMs >= targetMs) {
      groups.push(group);
      group = [];
    }
  }
  if (group.length) groups.push(group);

  const motions = ["push-in", "pan-left", "pull-out", "pan-right"];
  return groups.map((pagesInScene, index) => {
    const nextStart = groups[index + 1]?.[0].startMs;
    const overlapHalf = Math.round(transitionMs / 2);
    const boundaryStart = groups[index][0].startMs;
    const startMs = index === 0 ? 0 : Math.max(0, boundaryStart - overlapHalf);
    const endMs = nextStart ? nextStart + overlapHalf : pagesInScene.at(-1).endMs + 800;
    const caption = pagesInScene.map((page) => page.text).join("，");
    return {
      id: `scene-${String(index + 1).padStart(2, "0")}`,
      startMs,
      endMs,
      caption,
      searchQuery: caption,
      image: "",
      motion: motions[index % motions.length],
      trackIndex: index % 2,
    };
  });
}
