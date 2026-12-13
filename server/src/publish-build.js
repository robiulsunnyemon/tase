import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { getJson, objectKey, putJson, uploadBuild } from "./storage.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const mobile = path.resolve(root, "../mobile");
const domain = process.env.BUILD_DOMAIN || "";
const id = process.env.BUILD_ID || "";
const format = process.env.BUILD_FORMAT || "aab";
const packageName = process.env.BUILD_PACKAGE || "";
const apiBase = process.env.BUILD_API_BASE || "";
const failed = process.env.BUILD_STATUS !== "success";
const key = `shops/${domain.toLowerCase().replace(/[^a-z0-9.-]/g, "_")}/status.json`;

const output = {
  apk: path.join(mobile, "build", "app", "outputs", "flutter-apk", "app-release.apk"),
  aab: path.join(mobile, "build", "app", "outputs", "bundle", "release", "app-release.aab"),
};

const previous = (await getJson(key)) || {};
const now = new Date().toISOString();
const files = [];
let error = "";
if (!failed) {
  const kinds = format === "apk" ? ["apk"] : format === "both" ? ["aab", "apk"] : ["aab"];
  for (const kind of kinds) {
    const source = output[kind];
    if (!fs.existsSync(source)) {
      error = `The ${kind.toUpperCase()} file was not created.`;
      break;
    }
    const bytes = fs.statSync(source).size;
    const stored = await uploadBuild(domain, kind, source);
    files.push({ kind, bytes, storage: "r2", key: stored || objectKey(domain, kind) });
  }
}
const ready = !failed && !error && files.length > 0;
const history = Array.isArray(previous.history) ? previous.history : [];
const entry = {
  id: id || previous.id || "",
  status: ready ? "ready" : "failed",
  format,
  packageName,
  startedAt: previous.startedAt || now,
  finishedAt: now,
  progress: ready ? 100 : previous.progress || 0,
  step: ready ? "Finished" : "Failed",
  error: ready ? "" : error || "The GitHub build failed. Open the Actions tab on the tase repository.",
};
history.unshift({
  id: entry.id,
  status: entry.status,
  format,
  packageName,
  startedAt: entry.startedAt,
  finishedAt: now,
  progress: entry.progress,
  step: entry.step,
  error: entry.error,
});
await putJson(key, {
  ...entry,
  apiBase: apiBase || previous.apiBase || "",
  log: ready ? "Built on GitHub." : entry.error,
  files: ready ? files : [],
  history: history.slice(0, 5),
  updatedAt: now,
});
console.log(ready ? "published" : "marked-failed");
