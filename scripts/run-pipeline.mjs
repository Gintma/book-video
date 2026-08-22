import {parseArgs} from "../src/args.mjs";
import {buildComposition} from "./build-composition.mjs";
import {fetchImages} from "./fetch-images.mjs";
import {generateVoice} from "./generate-voice.mjs";
import {planScenes} from "./plan-scenes.mjs";

const args = parseArgs();
const projectFile = args.project || "data/project.json";
const stages = ["voice", "plan", "images", "compose"];
const only = args.only ? String(args.only).split(",").map((value) => value.trim()) : null;
const fromIndex = args.from ? stages.indexOf(String(args.from)) : 0;
if (args.from && fromIndex < 0) throw new Error(`Unknown --from stage: ${args.from}`);
const selected = only ?? stages.slice(fromIndex);
const force = Boolean(args.force);
if (selected.includes("voice")) await generateVoice({projectFile, force});
if (selected.includes("plan")) await planScenes({projectFile, force});
if (selected.includes("images")) await fetchImages({projectFile, force});
if (selected.includes("compose")) await buildComposition({projectFile});
console.log(`Pipeline complete: ${selected.join(" -> ")}. Run npm run dev for review, then npm run render.`);
