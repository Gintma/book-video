export const DEFAULT_FORBIDDEN_NARRATION_PHRASES = [
  "读",
  "看",
  "这本书",
  "本书",
  "书中",
  "书里",
  "作者",
  "阅读",
  "读完",
  "读过",
  "去读",
  "值得读",
  "看完",
  "看过",
  "去看",
  "值得看",
];

function compact(value) {
  return String(value ?? "").replace(/\s+/g, "");
}

function narrationSentences(value) {
  return String(value ?? "")
    .match(/[^。！？!?]+[。！？!?]?/gu)
    ?.map((sentence) => sentence.trim())
    .filter(Boolean) ?? [];
}

function withoutPunctuation(value) {
  return compact(value).replace(/[\p{P}\p{S}]/gu, "");
}

export function validateNarrationCopy(project, script) {
  const text = compact(script);
  const rules = project.copyRules ?? {};
  const errors = [];
  if (!text) return ["narration script is empty"];

  const title = compact(project.title);
  const author = compact(project.literary?.author);
  const sentences = narrationSentences(script);
  const requireTitleAnnouncement = rules.requireTitleAnnouncement === true;

  if (requireTitleAnnouncement && title && title !== "图片短视频") {
    const announcement = sentences[1] ?? "";
    const normalizedAnnouncement = withoutPunctuation(announcement);
    const normalizedTitle = withoutPunctuation(title);
    const validAnnouncementPrefixes = [
      `今天分享${normalizedTitle}`,
      `今天分享的是${normalizedTitle}`,
    ];
    if (!validAnnouncementPrefixes.some((prefix) => normalizedAnnouncement.startsWith(prefix))) {
      errors.push(
        `the second sentence must announce the title as: 今天分享《${project.title}》 or 今天分享的是《${project.title}》`,
      );
    }
    const titleSentenceIndexes = sentences
      .map((sentence, index) => (compact(sentence).includes(title) ? index : -1))
      .filter((index) => index >= 0);
    if (titleSentenceIndexes.some((index) => index !== 1)) {
      errors.push(`the title may only appear in the second sentence: ${project.title}`);
    }
  } else if (rules.omitTitleAndAuthor !== false && title && title !== "图片短视频" && text.includes(title)) {
    errors.push(`narration must not mention the title: ${project.title}`);
  }

  if ((rules.omitAuthor !== false || rules.omitTitleAndAuthor !== false) && author && author !== "作者" && author !== "作者名" && text.includes(author)) {
    errors.push(`narration must not mention the author: ${project.literary.author}`);
  }

  const phraseScanText = title ? text.replaceAll(title, "") : text;
  for (const phrase of rules.forbiddenPhrases ?? DEFAULT_FORBIDDEN_NARRATION_PHRASES) {
    const normalized = compact(phrase);
    if (normalized && phraseScanText.includes(normalized)) {
      errors.push(`narration contains a forbidden phrase: ${phrase}`);
    }
  }
  return [...new Set(errors)];
}
