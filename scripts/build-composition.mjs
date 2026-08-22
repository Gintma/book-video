import {access, copyFile, writeFile} from "node:fs/promises";
import path from "node:path";
import {parseArgs} from "../src/args.mjs";
import {recordBuildStage, stageTimer} from "../src/build-state.mjs";
import {renderCaptionsComposition, renderComposition} from "../src/html.mjs";
import {semanticHtmlHash} from "../src/html-hash.mjs";
import {ensureParent} from "../src/io.mjs";
import {validateProject} from "../src/project.mjs";
import {loadProjectState, saveProjectState} from "../src/project-store.mjs";
import {compositionInputHash} from "../src/workflow-hash.mjs";

async function exists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

export async function buildComposition({root = process.cwd(), projectFile = "data/project.json"} = {}) {
  const timer = stageTimer();
  const {project, errors} = validateProject(await loadProjectState({root, projectFile}), {requireAssets: true});
  if (errors.length) throw new Error(`Invalid project:\n- ${errors.join("\n- ")}`);
  for (const scene of project.scenes) {
    if (!(await exists(path.resolve(root, scene.image)))) throw new Error(`Missing image: ${scene.image}`);
  }
  for (const coverImage of project.literary.coverImages) {
    if (!(await exists(path.resolve(root, coverImage)))) throw new Error(`Missing cover image: ${coverImage}`);
  }

  const hasNarration = await exists(path.resolve(root, project.audio.narration));
  const hasBgm = Boolean(project.audio.bgm) && (await exists(path.resolve(root, project.audio.bgm)));
  const hasIntroVideo =
    Boolean(project.literary.introVideo) && (await exists(path.resolve(root, project.literary.introVideo)));
  const hasWaterDrop =
    Boolean(project.audio.waterDrop) && (await exists(path.resolve(root, project.audio.waterDrop)));
  const hasCoverSwitch =
    Boolean(project.audio.coverSwitch) && (await exists(path.resolve(root, project.audio.coverSwitch)));
  if (project.literary.introVideo && !hasIntroVideo) {
    throw new Error(`Missing intro video: ${project.literary.introVideo}`);
  }
  if (project.audio.waterDrop && !hasWaterDrop) {
    throw new Error(`Missing water drop SFX: ${project.audio.waterDrop}`);
  }
  if (project.audio.coverSwitch && !hasCoverSwitch) {
    throw new Error(`Missing cover switch SFX: ${project.audio.coverSwitch}`);
  }
  for (const font of [
    "assets/fonts/noto-sans-sc-variable.ttf",
    "assets/fonts/noto-serif-sc-variable.ttf",
    "assets/fonts/weibei-sc-bold.otf",
  ]) {
    if (!(await exists(path.resolve(root, font)))) throw new Error(`Missing font: ${font}`);
  }
  const vendorTarget = path.resolve(root, "assets/vendor/gsap.min.js");
  await ensureParent(vendorTarget);
  await copyFile(path.resolve(root, "node_modules/gsap/dist/gsap.min.js"), vendorTarget);
  const captionsTarget = path.resolve(root, "compositions/captions.html");
  await ensureParent(captionsTarget);
  const captionsHtml = renderCaptionsComposition(project);
  const indexHtml = renderComposition(project, {
      hasNarration,
      hasBgm,
      hasIntroVideo,
      hasWaterDrop,
      hasCoverSwitch,
    });
  await writeFile(captionsTarget, captionsHtml);
  await writeFile(path.resolve(root, "index.html"), indexHtml);
  await saveProjectState({root, project, projectFile});
  await recordBuildStage(root, "compose", timer.finish({
    inputHash: compositionInputHash(project),
    indexSemanticHash: semanticHtmlHash(indexHtml),
    captionsSemanticHash: semanticHtmlHash(captionsHtml),
    width: project.format.width,
    height: project.format.height,
    fps: project.format.fps,
  }));
  return {project, hasNarration, hasBgm, hasIntroVideo, hasWaterDrop, hasCoverSwitch};
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = parseArgs();
  const result = await buildComposition({projectFile: args.project || "data/project.json"});
  console.log(
    `Composition built (${result.project.scenes.length} scenes, narration=${result.hasNarration}, bgm=${result.hasBgm}, introVideo=${result.hasIntroVideo}, waterDrop=${result.hasWaterDrop}, coverSwitch=${result.hasCoverSwitch}).`,
  );
}
