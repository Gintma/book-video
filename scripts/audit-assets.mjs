import {auditProjectAssets} from "../src/assets.mjs";
import {loadProjectState} from "../src/project-store.mjs";

const root = process.cwd();
const report = await auditProjectAssets({root, project: await loadProjectState({root})});
console.log(`Referenced media: ${report.referenced.length}`);
if (!report.unreferenced.length) console.log("Unreferenced media: none");
else console.log(`Unreferenced media (${report.unreferenced.length}):\n${report.unreferenced.map((file) => `- ${file}`).join("\n")}`);
