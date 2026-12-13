import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { packageNameFor, shopConfig } from "./shop-store.js";
import { deleteBuild, getJson, objectKey, putJson, r2Config, signedBuildUrl, uploadBuild } from "./storage.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const mobileDir = path.resolve(root, "../mobile");
const propsPath = path.join(mobileDir, "android", "tase.properties");
const buildsDir = path.join(root, "data", "builds");
const packagePattern = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/;

let active = null;

function safeKey(domain) {
  return String(domain).toLowerCase().replace(/[^a-z0-9.-]/g, "_");
}

function buildDir(domain) {
  return path.join(buildsDir, safeKey(domain));
}

function statusPath(domain) {
  return path.join(buildDir(domain), "status.json");
}

function historyPath(domain) {
  return path.join(buildDir(domain), "history.json");
}

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return fallback;
  }
}

function readStatus(domain) {
  return readJson(statusPath(domain), null);
}

function writeStatus(domain, status) {
  fs.mkdirSync(buildDir(domain), { recursive: true });
  fs.writeFileSync(statusPath(domain), `${JSON.stringify(status, null, 2)}\n`);
}

function readHistory(domain) {
  const history = readJson(historyPath(domain), []);
  return Array.isArray(history) ? history : [];
}

function fileName(kind) {
  return kind === "apk" ? "app-release.apk" : "app-release.aab";
}

function historyItem(entry) {
  return {
    id: entry.id,
    status: entry.status,
    format: entry.format,
    packageName: entry.packageName,
    startedAt: entry.startedAt || "",
    finishedAt: entry.finishedAt || "",
    progress: entry.progress || 0,
    step: entry.step || "",
    error: entry.error || "",
  };
}

function pruneHistoryFiles(domain) {
  const historyRoot = path.join(buildDir(domain), "history");
  fs.rmSync(historyRoot, { recursive: true, force: true });
}

function remember(domain, entry) {
  const id = String(entry.id || "");
  if (!/^[a-z0-9]+$/.test(id)) return;
  const history = readHistory(domain).filter((item) => item.id !== id);
  history.unshift(historyItem({ ...entry, id }));
  const kept = history.slice(0, 5).map(historyItem);
  fs.mkdirSync(buildDir(domain), { recursive: true });
  fs.writeFileSync(historyPath(domain), `${JSON.stringify(kept, null, 2)}\n`);
  pruneHistoryFiles(domain);
}

export function progressFromLog(log, { done = false, phase = 0 } = {}) {
  if (done) return { progress: 100, step: "Finished" };
  const rules = [
    [/Resolving dependencies/i, 12, "Resolving dependencies"],
    [/Got dependencies/i, 22, "Dependencies ready"],
    [/Running Gradle task/i, 40, "Running Gradle"],
    [/bundleRelease|assembleRelease/i, 55, "Compiling the app"],
    [/Built build/i, 88, "Saving the app file"],
  ];
  let progress = 8;
  let step = "Starting";
  for (const [pattern, value, label] of rules) {
    if (pattern.test(log)) {
      progress = value;
      step = label;
    }
  }
  const marks = [...String(log).matchAll(/(\d{1,3})%/g)]
    .map((match) => Number(match[1]))
    .filter((value) => value > 0 && value < 100);
  if (marks.length) {
    const gradle = Math.min(84, 28 + Math.round(Math.max(...marks) * 0.5));
    if (gradle > progress) {
      progress = gradle;
      step = "Running Gradle";
    }
  }
  if (phase > 0) {
    progress = Math.min(96, 50 + Math.round(progress / 2));
    step = progress >= 88 ? "Saving the app file" : "Building the next file";
  }
  return { progress: Math.min(progress, 96), step };
}

export function normalizeFormat(value) {
  if (value === "apk" || value === "both") return value;
  return "aab";
}

export function normalizePackageName(value, fallback) {
  const packageName = String(value || "").trim().toLowerCase() || fallback;
  if (!packagePattern.test(packageName) || packageName.length > 120) {
    const error = new Error("Check the package name.");
    error.status = 400;
    error.errors = {
      packageName: "Use lowercase letters, numbers, and dots, like com.tase.shop. Each part must start with a letter.",
    };
    throw error;
  }
  return packageName;
}

function filesOnDisk(domain, saved) {
  if (Array.isArray(saved?.files) && saved.files.length) return saved.files;
  if (saved?.status !== "ready") return [];
  const files = [];
  for (const kind of ["aab", "apk"]) {
    const file = path.join(buildDir(domain), fileName(kind));
    if (fs.existsSync(file)) files.push({ kind, bytes: fs.statSync(file).size });
  }
  return files;
}

function remoteStatusKey(domain) {
  return `shops/${safeKey(domain)}/status.json`;
}

function present(domain, saved, origin) {
  const diskHistory = readHistory(domain);
  const historySource = diskHistory.length ? diskHistory : saved?.history;
  const history = (Array.isArray(historySource) ? historySource : []).map(historyItem);
  const fallbackPackage = packageNameFor(domain);
  const files = filesOnDisk(domain, saved);
  return {
    id: saved?.id || "",
    status: saved?.status || "idle",
    packageName: saved?.packageName || fallbackPackage,
    format: normalizeFormat(saved?.format),
    apiBase: origin || "",
    error: saved?.error || "",
    startedAt: saved?.startedAt || "",
    finishedAt: saved?.finishedAt || "",
    progress: saved?.status === "ready" ? 100 : saved?.progress || 0,
    step: saved?.step || (saved?.status === "ready" ? "Finished" : ""),
    log: saved?.log || "",
    files: files.map((file) => ({ kind: file.kind, bytes: file.bytes })),
    storage: files.some((file) => file.storage === "r2") ? "r2" : files.length ? "local" : "none",
    history,
    running: Boolean(active && active.domain === domain),
    updatedAt: saved?.updatedAt || "",
  };
}

export async function buildStatus(domain, origin) {
  if (process.env.VERCEL) {
    const saved = await getJson(remoteStatusKey(domain));
    return present(domain, saved, origin);
  }
  const saved = readStatus(domain);
  if (saved?.status === "building" && (!active || active.domain !== domain)) {
    saved.status = "failed";
    saved.error = saved.error || "The build stopped because the server restarted.";
    saved.finishedAt = saved.finishedAt || new Date().toISOString();
    saved.updatedAt = new Date().toISOString();
    writeStatus(domain, saved);
    remember(domain, saved);
  }
  return present(domain, saved?.status === "building" && (!active || active.domain !== domain) ? readStatus(domain) : saved, origin);
}

function writeBuildProps(shop, packageName) {
  const label = String(shop.name || "Tase").replace(/[\r\n=]/g, " ").trim().slice(0, 30) || "Tase";
  fs.writeFileSync(propsPath, `applicationId=${packageName}\nappLabel=${label}\n`);
}

function outputPath(target) {
  if (target === "apk") {
    return path.join(mobileDir, "build", "app", "outputs", "flutter-apk", "app-release.apk");
  }
  return path.join(mobileDir, "build", "app", "outputs", "bundle", "release", "app-release.aab");
}

function localFile(domain, kind) {
  return path.join(buildDir(domain), fileName(kind));
}

function clearFlutterOutput() {
  fs.rmSync(path.join(mobileDir, "build"), { recursive: true, force: true });
}

async function storeOutput(domain, kind, source) {
  const bytes = fs.statSync(source).size;
  if (r2Config()) {
    const key = await uploadBuild(domain, kind, source);
    fs.rmSync(localFile(domain, kind), { force: true });
    return { kind, bytes, storage: "r2", key };
  }
  const dest = localFile(domain, kind);
  if (path.resolve(source) !== path.resolve(dest)) fs.copyFileSync(source, dest);
  return { kind, bytes, storage: "local" };
}

async function removeOtherKinds(domain, keep) {
  for (const kind of ["aab", "apk"]) {
    if (keep.includes(kind)) continue;
    fs.rmSync(localFile(domain, kind), { force: true });
    if (r2Config()) await deleteBuild(objectKey(domain, kind));
  }
}

async function releaseExpired(domain) {
  const saved = readStatus(domain);
  if (!saved || !Array.isArray(saved.files) || !saved.files.length) return;
  const now = Date.now();
  const kept = [];
  let changed = false;
  for (const file of saved.files) {
    const due = file.releaseAfter && Date.parse(file.releaseAfter) <= now;
    if (due && file.storage === "r2" && file.key) {
      await deleteBuild(file.key);
      changed = true;
      continue;
    }
    kept.push(file);
  }
  if (!changed) return;
  saved.files = kept;
  saved.updatedAt = new Date().toISOString();
  writeStatus(domain, saved);
}

export async function prepareStorage(domain) {
  pruneHistoryFiles(domain);
  await releaseExpired(domain);
  if (!r2Config()) return;
  const saved = readStatus(domain);
  if (!saved || saved.status !== "ready" || !Array.isArray(saved.files)) return;
  const next = [];
  let changed = false;
  try {
    for (const file of saved.files) {
      if (file.storage === "r2" && file.key) {
        fs.rmSync(localFile(domain, file.kind), { force: true });
        next.push(file);
        continue;
      }
      const source = localFile(domain, file.kind);
      if (!fs.existsSync(source)) continue;
      const stored = await storeOutput(domain, file.kind, source);
      fs.rmSync(source, { force: true });
      next.push({ ...stored, releaseAfter: file.releaseAfter || "" });
      changed = true;
    }
  } catch {
    return;
  }
  if (!changed) return;
  saved.files = next;
  saved.updatedAt = new Date().toISOString();
  writeStatus(domain, saved);
}

export async function beginDownload(domain, kind, filename) {
  if (process.env.VERCEL) {
    const key = remoteStatusKey(domain);
    const saved = await getJson(key);
    const file = (saved?.files || []).find((item) => item.kind === kind);
    if (!file?.key) return null;
    if (!file.releaseAfter) {
      file.releaseAfter = new Date(Date.now() + 20 * 60 * 1000).toISOString();
      saved.updatedAt = new Date().toISOString();
      await putJson(key, saved);
    }
    return { url: await signedBuildUrl(file.key, filename || fileName(kind)) };
  }
  await prepareStorage(domain);
  const saved = readStatus(domain);
  const file = (saved?.files || []).find((item) => item.kind === kind);
  if (file?.storage === "r2" && file.key) {
    if (!file.releaseAfter) {
      file.releaseAfter = new Date(Date.now() + 20 * 60 * 1000).toISOString();
      saved.updatedAt = new Date().toISOString();
      writeStatus(domain, saved);
    }
    return { url: await signedBuildUrl(file.key, filename || fileName(kind)) };
  }
  const filePath = localFile(domain, kind);
  if (!fs.existsSync(filePath)) return null;
  if (file || saved?.status === "ready") return { path: filePath };
  return null;
}

export function consumeLocalDownload(domain, kind) {
  fs.rmSync(localFile(domain, kind), { force: true });
  const saved = readStatus(domain);
  if (!saved || !Array.isArray(saved.files)) return;
  saved.files = saved.files.filter((file) => file.kind !== kind);
  saved.updatedAt = new Date().toISOString();
  writeStatus(domain, saved);
}

export async function sweepReleases() {
  if (!fs.existsSync(buildsDir)) return;
  for (const name of fs.readdirSync(buildsDir)) {
    const dir = path.join(buildsDir, name);
    if (!fs.statSync(dir).isDirectory()) continue;
    await prepareStorage(name);
  }
}

async function queueGithubBuild(domain, input, origin) {
  const shop = shopConfig(domain);
  if (!shop.domain || !shop.token || shop.redacted) {
    const error = new Error("Connect the shop before building its app.");
    error.status = 400;
    throw error;
  }
  const key = remoteStatusKey(domain);
  const current = await getJson(key);
  if (current?.status === "building") {
    const error = new Error("This shop app is already building.");
    error.status = 409;
    throw error;
  }
  const token = process.env.GITHUB_BUILD_TOKEN || "";
  if (!token) {
    const error = new Error("Add GITHUB_BUILD_TOKEN on Vercel. Tase uses it to start the build on GitHub.");
    error.status = 400;
    throw error;
  }
  const format = normalizeFormat(input.format);
  const packageName = normalizePackageName(input.packageName, packageNameFor(shop.domain));
  const id = Date.now().toString(36);
  const status = {
    id,
    status: "building",
    packageName,
    format,
    apiBase: origin || "",
    error: "",
    startedAt: new Date().toISOString(),
    finishedAt: "",
    progress: 5,
    step: "Queued on GitHub",
    log: "",
    files: [],
    history: Array.isArray(current?.history) ? current.history : [],
    updatedAt: new Date().toISOString(),
  };
  await putJson(key, status);
  const repo = process.env.GITHUB_REPOSITORY || "robiulsunnyemon/tase";
  const appLabel = String(shop.name || "Tase").replace(/[\r\n]/g, " ").trim().slice(0, 30) || "Tase";
  const response = await fetch(
    `https://api.github.com/repos/${repo}/actions/workflows/build-android.yml/dispatches`,
    {
      method: "POST",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "tase",
      },
      body: JSON.stringify({
        ref: "main",
        inputs: {
          domain: shop.domain,
          packageName,
          format,
          buildId: id,
          apiBase: origin || "",
          appLabel,
        },
      }),
    },
  );
  if (!response.ok) {
    status.status = "failed";
    status.error = "GitHub did not start the build.";
    status.finishedAt = new Date().toISOString();
    status.updatedAt = status.finishedAt;
    await putJson(key, status);
    const error = new Error("GitHub did not start the build.");
    error.status = 502;
    throw error;
  }
  return present(domain, status, origin);
}

export async function startBuild(domain, input = {}, origin = "") {
  if (process.env.VERCEL) return queueGithubBuild(domain, input, origin);
  const shop = shopConfig(domain);
  if (!shop.domain || !shop.token || shop.redacted) {
    const error = new Error("Connect the shop before building its app.");
    error.status = 400;
    throw error;
  }
  if (active) {
    const error = new Error("Another shop app is already building.");
    error.status = 409;
    throw error;
  }

  const format = normalizeFormat(input.format);
  const packageName = normalizePackageName(input.packageName, packageNameFor(shop.domain));
  const apiBase = origin || "";
  const startedAt = new Date().toISOString();
  const id = Date.now().toString(36);
  const targets = format === "apk" ? ["apk"] : format === "both" ? ["appbundle", "apk"] : ["appbundle"];
  let log = "";
  let phase = 0;
  let settled = false;
  let saving = false;
  let lastWrite = 0;

  function snapshot(partial = {}) {
    const parsed = progressFromLog(log, { done: partial.status === "ready", phase });
    const next = {
      id,
      status: partial.status || "building",
      packageName,
      format,
      apiBase,
      error: partial.error || "",
      startedAt,
      finishedAt: partial.finishedAt || "",
      progress: partial.status === "ready" ? 100 : parsed.progress,
      step: partial.status === "ready" ? "Finished" : parsed.step,
      log: log.slice(-12000),
      files: partial.files || [],
      updatedAt: new Date().toISOString(),
    };
    writeStatus(shop.domain, next);
    return next;
  }

  function cleanup() {
    active = null;
    try {
      fs.rmSync(propsPath, { force: true });
    } catch {
      // The next build rewrites this file.
    }
  }

  function finishFail(message) {
    if (settled) return;
    settled = true;
    cleanup();
    const status = snapshot({
      status: "failed",
      error: message,
      finishedAt: new Date().toISOString(),
    });
    remember(shop.domain, status);
  }

  async function finishOk() {
    if (settled || saving) return;
    saving = true;
    const files = [];
    const produced = [];
    try {
      fs.mkdirSync(buildDir(shop.domain), { recursive: true });
      if (format !== "apk") produced.push("aab");
      if (format !== "aab") produced.push("apk");
      for (const kind of produced) {
        const source = outputPath(kind === "apk" ? "apk" : "appbundle");
        if (!fs.existsSync(source)) throw new Error(`The ${kind.toUpperCase()} file was not created.`);
        files.push(await storeOutput(shop.domain, kind, source));
      }
      await removeOtherKinds(shop.domain, produced);
    } catch (error) {
      saving = false;
      finishFail(error instanceof Error ? error.message : "Could not save the app file.");
      return;
    }
    try {
      clearFlutterOutput();
    } catch {
      // A locked temporary file can stay. The downloadable app is already stored.
    }
    settled = true;
    cleanup();
    const status = snapshot({
      status: "ready",
      finishedAt: new Date().toISOString(),
      files,
    });
    remember(shop.domain, status);
  }

  function run(index) {
    if (settled) return;
    if (index >= targets.length) {
      finishOk();
      return;
    }
    phase = index;
    const child = spawn(
      "flutter",
      [
        "build",
        targets[index],
        `--dart-define=SHOP_DOMAIN=${shop.domain}`,
        `--dart-define=API_BASE=${apiBase}`,
      ],
      { cwd: mobileDir, shell: true, windowsHide: true },
    );
    active = { domain: shop.domain, child };
    const append = (chunk) => {
      log = `${log}${chunk.toString()}`.slice(-20000);
      const now = Date.now();
      if (now - lastWrite > 800) {
        lastWrite = now;
        snapshot({ status: "building" });
      }
    };
    child.stdout?.on("data", append);
    child.stderr?.on("data", append);
    child.on("error", (error) => finishFail(error.message));
    child.on("close", (code) => {
      if (settled) return;
      if (code !== 0) {
        const tail = log.trim().split("\n").slice(-6).join(" ");
        finishFail(tail || `Build exited with code ${code}.`);
        return;
      }
      run(index + 1);
    });
  }

  writeBuildProps(shop, packageName);
  snapshot({ status: "building" });
  run(0);
  return buildStatus(shop.domain, origin);
}
