import {parseArgs} from "../src/args.mjs";
import {loadBuildState, recordBuildStage, stageTimer} from "../src/build-state.mjs";
import {buildScenesFromPages, groupWordsIntoPages} from "../src/captions.mjs";
import {withDefaults} from "../src/project.mjs";
import {loadProjectState, saveProjectState} from "../src/project-store.mjs";
import {planInputHash} from "../src/workflow-hash.mjs";

export async function planScenes({root = process.cwd(), projectFile = "data/project.json", force = false} = {}) {
  const project = withDefaults(await loadProjectState({root, projectFile}));
  if (!project.captions.words.length) throw new Error("No caption words found. Run npm run voice first.");
  const inputHash = planInputHash(project);
  const previous = (await loadBuildState(root)).stages?.plan;
  if (!force && previous?.inputHash === inputHash && project.captions.pages.length && project.scenes.length) {
    console.log("plan: unchanged, using cached captions and scenes");
    return project;
  }
  const timer = stageTimer();
  const previousScenes = project.scenes;
  const translationsByText = new Map(
    project.captions.pages
      .filter((page) => page.translation)
      .map((page) => [page.text, page.translation]),
  );
  project.captions.pages = groupWordsIntoPages(project.captions.words, {
    maxChars: project.captions.maxCharactersPerPage,
    sentencePerPage: project.captions.sentencePerPage,
  }).map((page) => ({
    ...page,
    ...(translationsByText.has(page.text) ? {translation: translationsByText.get(page.text)} : {}),
  }));
  project.scenes = buildScenesFromPages(project.captions.pages).map((scene, index) => {
    const previous = previousScenes.find((item) => item.id === scene.id) ?? previousScenes[index];
    if (!previous) return scene;
    return {
      ...scene,
      searchQuery: previous.searchQuery || scene.searchQuery,
      image: previous.image || scene.image,
      ...(previous.pexels ? {pexels: previous.pexels} : {}),
    };
  });
  await saveProjectState({root, project, projectFile});
  await recordBuildStage(root, "plan", timer.finish({
    inputHash,
    pageCount: project.captions.pages.length,
    sceneCount: project.scenes.length,
  }));
  return project;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = parseArgs();
  const project = await planScenes({
    projectFile: args.project || "data/project.json",
    force: Boolean(args.force),
  });
  console.log(`Planned ${project.scenes.length} image scenes.`);
}
