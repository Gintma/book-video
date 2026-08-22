import {readFile} from "node:fs/promises";
import path from "node:path";
import {parseArgs} from "../src/args.mjs";
import {groupWordsIntoPages} from "../src/captions.mjs";
import {loadLocalEnv} from "../src/env.mjs";
import {access} from "node:fs/promises";
import {loadBuildState, recordBuildStage, stageTimer} from "../src/build-state.mjs";
import {readJson} from "../src/io.mjs";
import {generateMiniMaxNarration, materializeMiniMaxNarration} from "../src/minimax.mjs";
import {withDefaults} from "../src/project.mjs";
import {validateNarrationCopy} from "../src/copy.mjs";
import {loadProjectState, saveProjectState} from "../src/project-store.mjs";
import {voiceInputHash} from "../src/workflow-hash.mjs";

async function exists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

export async function generateVoice({
  root = process.cwd(),
  projectFile = "data/project.json",
  reuseResponse = false,
  force = false,
} = {}) {
  await loadLocalEnv(root);
  const project = withDefaults(await loadProjectState({root, projectFile}));
  const absoluteScript = path.resolve(root, project.script || "input/script.txt");
  const copyErrors = validateNarrationCopy(project, await readFile(absoluteScript, "utf8"));
  if (copyErrors.length) throw new Error(`Invalid narration copy:\n- ${copyErrors.join("\n- ")}`);
  const inputHash = await voiceInputHash(root, project);
  const previous = (await loadBuildState(root)).stages?.voice;
  const hasOutput = project.captions.words.length > 0 && await exists(path.resolve(root, project.audio.narration));
  if (!force && previous?.inputHash === inputHash && hasOutput) {
    console.log("voice: unchanged, using cached narration and timestamps");
    return project;
  }
  const timer = stageTimer();
  const translationsByText = new Map(
    project.captions.pages
      .filter((page) => page.translation)
      .map((page) => [page.text, page.translation]),
  );
  const result = reuseResponse
    ? await materializeMiniMaxNarration({
        root,
        project,
        response: await readJson(path.resolve(root, "data/minimax-response.json")),
        outputPath: project.audio.narration,
      })
    : await generateMiniMaxNarration({
        root,
        project,
        scriptPath: project.script || "input/script.txt",
        outputPath: project.audio.narration,
        rawPath: "data/minimax-response.json",
      });
  project.captions.words = result.words;
  project.captions.pages = groupWordsIntoPages(result.words, {
    maxChars: project.captions.maxCharactersPerPage,
    sentencePerPage: project.captions.sentencePerPage,
  }).map((page) => ({
    ...page,
    ...(translationsByText.has(page.text) ? {translation: translationsByText.get(page.text)} : {}),
  }));
  project.audio.narrationDurationMs = result.audioDurationMs;
  await saveProjectState({root, project, projectFile});
  await recordBuildStage(root, "voice", timer.finish({
    inputHash,
    output: project.audio.narration,
    wordCount: result.words.length,
    narrationDurationMs: result.audioDurationMs,
  }));
  return project;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = parseArgs();
  await generateVoice({
    projectFile: args.project || "data/project.json",
    reuseResponse: Boolean(args["reuse-response"]),
    force: Boolean(args.force),
  });
  console.log("MiniMax narration and word timestamps saved.");
}
