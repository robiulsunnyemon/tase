import crypto from "crypto";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { getJson, putJson, r2Config } from "./storage.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const dataDir = path.join(root, "data");
const shopsDir = path.join(dataDir, "shops");
const legacyPath = path.join(dataDir, "shop.json");
const memory = new Map();
const colorPattern = /^#[0-9a-fA-F]{6}$/;
const shopFonts = ["Inter", "Manrope", "Outfit", "Poppins", "Nunito", "Playfair Display"];

function shopFont(value) {
  return shopFonts.includes(value) ? value : "Inter";
}

export function normalizeDomain(value) {
  return String(value || "")
    .trim()
    .replace(/^https?:\/\//, "")
    .replace(/\/$/, "")
    .toLowerCase();
}

export function packageNameFor(domain) {
  const handle = normalizeDomain(domain).replace(/\.myshopify\.com$/, "");
  let safe = handle.replace(/[^a-z0-9]/g, "");
  if (!safe || !/^[a-z]/.test(safe)) safe = `s${safe}`;
  return `com.tase.${safe.slice(0, 40)}`;
}

function envShop() {
  return {
    domain: normalizeDomain(process.env.SHOP_DOMAIN),
    token: process.env.STOREFRONT_TOKEN || "",
    tokenType: (process.env.STOREFRONT_TOKEN_TYPE || "private").toLowerCase(),
    name: process.env.SHOP_NAME || "Tase",
    primaryColor: process.env.PRIMARY_COLOR || "#111111",
    logoUrl: process.env.LOGO_URL || "",
    font: "Inter",
    contactEmail: process.env.CONTACT_EMAIL || "",
    access: process.env.SHOP_ACCESS === "frozen" ? "frozen" : "active",
    password: "",
    passwordDisabled: false,
    subscriptionActive: false,
    redacted: false,
  };
}

function fileFor(domain) {
  const safe = normalizeDomain(domain).replace(/[^a-z0-9.-]/g, "_");
  return path.join(shopsDir, `${safe}.json`);
}

function readFile(domain) {
  try {
    return JSON.parse(fs.readFileSync(fileFor(domain), "utf8"));
  } catch {
    return null;
  }
}

function configKey(domain) {
  const safe = normalizeDomain(domain).replace(/[^a-z0-9.-]/g, "_");
  return `config/${safe}.json`;
}

function writeDisk(shop) {
  fs.mkdirSync(shopsDir, { recursive: true });
  fs.writeFileSync(fileFor(shop.domain), `${JSON.stringify(shop, null, 2)}\n`);
}

async function persistShop(shop) {
  memory.set(shop.domain, shop);
  try {
    writeDisk(shop);
  } catch {
    // A hosted server has no lasting disk. The R2 copy is the record.
  }
  if (r2Config()) await putJson(configKey(shop.domain), shop);
}

export async function hydrateShop(domain) {
  const env = envShop();
  const key = normalizeDomain(domain) || env.domain;
  if (!key || memory.has(key)) return;
  const saved = readFile(key);
  if (saved) {
    memory.set(key, saved);
    return;
  }
  if (!r2Config()) return;
  const remote = await getJson(configKey(key));
  if (remote && typeof remote === "object") memory.set(key, { ...remote, domain: key });
}

export async function publishLocalShops() {
  if (!r2Config() || !fs.existsSync(shopsDir)) return;
  for (const name of fs.readdirSync(shopsDir)) {
    if (!name.endsWith(".json")) continue;
    const saved = JSON.parse(fs.readFileSync(path.join(shopsDir, name), "utf8"));
    if (saved?.domain) await persistShop(saved);
  }
}

function migrateLegacy() {
  if (!fs.existsSync(legacyPath)) return;
  try {
    const saved = JSON.parse(fs.readFileSync(legacyPath, "utf8"));
    const domain = normalizeDomain(saved.domain) || envShop().domain;
    if (domain && !fs.existsSync(fileFor(domain))) {
      writeDisk({ ...saved, domain });
    }
    fs.renameSync(legacyPath, `${legacyPath}.migrated`);
  } catch {
    // Leave the legacy file in place if it cannot be read.
  }
}

function blankShop(domain) {
  return {
    domain,
    token: "",
    tokenType: "public",
    name: "Tase",
    primaryColor: "#111111",
    logoUrl: "",
    font: "Inter",
    contactEmail: "",
    access: "active",
    password: "",
    passwordDisabled: false,
    subscriptionActive: false,
    redacted: false,
  };
}

export function shopConfig(domain) {
  migrateLegacy();
  const env = envShop();
  const key = normalizeDomain(domain) || env.domain;
  if (key && memory.has(key)) {
    const cached = memory.get(key);
    return { ...cached, domain: key, font: shopFont(cached.font), contactEmail: cached.contactEmail || "" };
  }
  const saved = key ? readFile(key) : null;
  if (saved?.redacted) {
    return { ...blankShop(key), name: saved.name || "Tase", access: "frozen", redacted: true };
  }
  if (saved) {
    return {
      domain: key,
      token: saved.token || (key === env.domain ? env.token : ""),
      tokenType: saved.tokenType || (key === env.domain ? env.tokenType : "public"),
      name: saved.name || (key === env.domain ? env.name : "Tase"),
      primaryColor: saved.primaryColor || "#111111",
      logoUrl: saved.logoUrl || "",
      font: shopFont(saved.font),
      contactEmail: saved.contactEmail || "",
      access: saved.access === "frozen" ? "frozen" : "active",
      password: saved.password || "",
      passwordDisabled: saved.passwordDisabled === true,
      subscriptionActive: saved.subscriptionActive === true,
      redacted: false,
    };
  }
  if (key && key === env.domain) return env;
  return blankShop(key);
}

const passwordAlphabet = "abcdefghijkmnpqrstuvwxyz23456789";

export function generatePassword() {
  let password = "";
  for (let i = 0; i < 10; i += 1) {
    password += passwordAlphabet[crypto.randomInt(passwordAlphabet.length)];
  }
  return password;
}

export function requestOrigin(req) {
  const host = String(req.get("x-forwarded-host") || req.get("host") || "")
    .split(",")[0]
    .trim();
  if (!host) return "";
  const proto = String(req.get("x-forwarded-proto") || req.protocol || "https")
    .split(",")[0]
    .trim();
  return `${proto}://${host}`.replace(/\/$/, "");
}

function privacyUrlFor(domain, origin) {
  const base = String(origin || "").replace(/\/$/, "");
  if (!base) return "";
  if (!domain) return `${base}/privacy`;
  return `${base}/privacy?shop=${encodeURIComponent(domain)}`;
}

export function passwordRequired(shop) {
  return !(shop.subscriptionActive && shop.passwordDisabled);
}

export function passwordMatches(shop, attempt) {
  const expected = shop.password || "";
  if (!expected) return false;
  const left = crypto.createHash("sha256").update(String(attempt ?? ""), "utf8").digest();
  const right = crypto.createHash("sha256").update(expected, "utf8").digest();
  return crypto.timingSafeEqual(left, right);
}

export function publicSettings(domain, origin) {
  const shop = shopConfig(domain);
  return {
    name: shop.name,
    primaryColor: shop.primaryColor,
    logoUrl: shop.logoUrl,
    font: shopFont(shop.font),
    contactEmail: shop.contactEmail || "",
    privacyUrl: privacyUrlFor(shop.domain, origin),
    access: shop.access,
    plan: shop.subscriptionActive ? "open" : "free",
    configured: Boolean(shop.domain && shop.token && !shop.redacted),
    domain: shop.domain,
    packageName: shop.domain ? packageNameFor(shop.domain) : "",
    passwordRequired: passwordRequired(shop),
    passwordSet: Boolean(shop.password),
    subscriptionActive: Boolean(shop.subscriptionActive),
  };
}

async function storedShop(shop) {
  if (!shop.domain || shop.redacted || shop.password) return shop;
  const next = { ...shop, password: generatePassword(), packageName: packageNameFor(shop.domain) };
  await persistShop(next);
  return next;
}

export async function adminSettings(domain, origin) {
  const shop = await storedShop(shopConfig(domain));
  return {
    ...publicSettings(domain, origin),
    password: shop.password || "",
    passwordDisabled: Boolean(shop.passwordDisabled),
  };
}

export async function updateSettings(input, domain, origin) {
  const key = normalizeDomain(domain || input.domain);
  if (!key) {
    const error = new Error("Shop domain is required.");
    error.status = 400;
    throw error;
  }
  const current = shopConfig(key);
  if (current.redacted) {
    const error = new Error("This shop data was deleted.");
    error.status = 410;
    throw error;
  }
  const next = { ...current, domain: key };
  const errors = {};

  if (input.name !== undefined) {
    const name = String(input.name).trim();
    if (!name) errors.name = "Enter a shop name.";
    else if (name.length > 40) errors.name = "Use 40 characters or fewer.";
    else next.name = name;
  }

  if (input.primaryColor !== undefined) {
    const color = String(input.primaryColor).trim();
    if (!colorPattern.test(color)) errors.primaryColor = "Use a color like #111111.";
    else next.primaryColor = color.toLowerCase();
  }

  if (input.logoUrl !== undefined) {
    const logo = String(input.logoUrl).trim();
    if (logo && !/^https:\/\/.+/i.test(logo)) {
      errors.logoUrl = "Enter an https link, or leave this empty.";
    }     else next.logoUrl = logo;
  }

  if (input.font !== undefined) {
    const font = String(input.font).trim();
    if (!shopFonts.includes(font)) errors.font = "Choose a font from the list.";
    else next.font = font;
  }

  if (input.contactEmail !== undefined) {
    const email = String(input.contactEmail).trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.contactEmail = "Enter a valid email.";
    } else next.contactEmail = email;
  }

  if (input.access !== undefined) {
    next.access = input.access === "frozen" ? "frozen" : "active";
  }

  if (input.token) {
    next.token = String(input.token);
    next.tokenType = input.tokenType === "private" ? "private" : "public";
  }

  if (input.subscriptionActive !== undefined) {
    next.subscriptionActive = input.subscriptionActive === true;
  }

  if (input.regeneratePassword === true || !next.password) {
    next.password = generatePassword();
  }

  if (input.passwordDisabled !== undefined) {
    const disable = input.passwordDisabled === true;
    if (disable && !next.subscriptionActive) {
      errors.passwordDisabled = "Pay the Open shop plan before turning the password off.";
    } else next.passwordDisabled = disable;
  }

  if (Object.keys(errors).length) {
    const error = new Error("Check the highlighted fields.");
    error.status = 400;
    error.errors = errors;
    throw error;
  }

  next.redacted = false;
  next.packageName = packageNameFor(key);
  await persistShop(next);
  return adminSettings(key, origin);
}

export async function eraseShop(domain) {
  const key = normalizeDomain(domain) || envShop().domain;
  if (!key) return;
  const current = shopConfig(key);
  await persistShop({
    ...blankShop(key),
    name: current.name || "Tase",
    access: "frozen",
    redacted: true,
  });
}
