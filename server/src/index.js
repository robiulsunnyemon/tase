import "dotenv/config";
import crypto from "crypto";
import cors from "cors";
import express from "express";
import { beginDownload, buildStatus, consumeLocalDownload, prepareStorage, startBuild, sweepReleases } from "./builds.js";
import {
  adminSettings,
  eraseShop,
  normalizeDomain,
  passwordMatches,
  passwordRequired,
  publicSettings,
  requestOrigin,
  hydrateShop,
  publishLocalShops,
  shopConfig,
  updateSettings,
} from "./shop-store.js";
import { guidePage, homePage, privacyPage } from "./pages.js";

const port = Number(process.env.PORT || 8787);
const apiVersion = process.env.STOREFRONT_API_VERSION || "2026-10";

function requestedShop(req) {
  return normalizeDomain(req.query.shop || req.get("x-tase-shop") || "");
}

function requireShop(req, res) {
  const shop = req.taseShop || shopConfig(requestedShop(req));
  if (!shop.domain || !shop.token) {
    res.status(404).json({
      error: "This shop is not connected.",
    });
    return null;
  }
  return shop;
}

async function storefront(shop, query, variables = {}) {
  const headers = {
    "Content-Type": "application/json",
  };
  if (shop.tokenType === "public") {
    headers["X-Shopify-Storefront-Access-Token"] = shop.token;
  } else {
    headers["Shopify-Storefront-Private-Token"] = shop.token;
  }

  const response = await fetch(
    `https://${shop.domain}/api/${apiVersion}/graphql.json`,
    {
      method: "POST",
      headers,
      body: JSON.stringify({ query, variables }),
    },
  );
  const body = await response.json();
  if (!response.ok || body.errors) {
    const message = body.errors?.map((error) => error.message).join("; ")
      || `Shopify request failed (${response.status})`;
    const error = new Error(message);
    error.status = response.status || 502;
    throw error;
  }
  return body.data;
}

function mapVariant(node) {
  return {
    id: node.id,
    title: node.title,
    available: node.availableForSale,
    price: node.price,
    image: node.image,
  };
}

function mapProduct(node) {
  return {
    id: node.id,
    title: node.title,
    description: node.description || "",
    handle: node.handle,
    image: node.featuredImage,
    price: node.priceRange?.minVariantPrice,
    variants: (node.variants?.edges || []).map((edge) => mapVariant(edge.node)),
  };
}

function mapCart(cart) {
  if (!cart) return null;
  return {
    id: cart.id,
    checkoutUrl: cart.checkoutUrl,
    totalQuantity: cart.totalQuantity,
    total: cart.cost?.totalAmount,
    lines: (cart.lines?.edges || []).map((edge) => {
      const merchandise = edge.node.merchandise;
      return {
        id: edge.node.id,
        quantity: edge.node.quantity,
        title: merchandise?.product?.title || merchandise?.title || "Item",
        variantTitle: merchandise?.title || "",
        price: merchandise?.price,
        image: merchandise?.image,
      };
    }),
  };
}

const productFields = `
  id
  title
  description
  handle
  featuredImage { url altText }
  priceRange { minVariantPrice { amount currencyCode } }
  variants(first: 20) {
    edges {
      node {
        id
        title
        availableForSale
        price { amount currencyCode }
        image { url altText }
      }
    }
  }
`;

const cartFields = `
  id
  checkoutUrl
  totalQuantity
  cost { totalAmount { amount currencyCode } }
  lines(first: 50) {
    edges {
      node {
        id
        quantity
        merchandise {
          ... on ProductVariant {
            id
            title
            price { amount currencyCode }
            image { url altText }
            product { title }
          }
        }
      }
    }
  }
`;

const app = express();
app.set("trust proxy", 1);
app.use(cors());
app.use(express.json());
app.use(async (req, res, next) => {
  try {
    await hydrateShop(requestedShop(req));
    next();
  } catch {
    res.status(500).json({ error: "Could not load the shop." });
  }
});

app.get("/", (_req, res) => {
  res.type("html").send(homePage());
});

app.get("/health", (_req, res) => {
  res.json({ ok: true, name: "tase" });
});

app.get("/api/mobile/v1/bootstrap", (req, res) => {
  const settings = publicSettings(requestedShop(req), requestOrigin(req));
  res.json({
    name: settings.name,
    primaryColor: settings.primaryColor,
    logoUrl: settings.logoUrl,
    font: settings.font,
    access: settings.access,
    configured: settings.configured,
    plan: settings.plan,
    domain: settings.domain,
    packageName: settings.packageName,
    passwordRequired: settings.passwordRequired,
    passwordSet: settings.passwordSet,
  });
});

const unlockAttempts = new Map();

function unlockAllowed(key) {
  const now = Date.now();
  const row = unlockAttempts.get(key) || { count: 0, reset: now + 60_000 };
  if (now > row.reset) {
    row.count = 0;
    row.reset = now + 60_000;
  }
  row.count += 1;
  unlockAttempts.set(key, row);
  return row.count <= 8;
}

app.post("/api/mobile/v1/unlock", (req, res) => {
  const shop = shopConfig(requestedShop(req));
  if (!shop.domain || !shop.token) {
    res.status(404).json({ error: "This shop is not connected." });
    return;
  }
  if (!passwordRequired(shop)) {
    res.json({ ok: true, token: "" });
    return;
  }
  const attemptKey = `${shop.domain}:${req.ip || ""}`;
  if (!unlockAllowed(attemptKey)) {
    res.status(429).json({ error: "Too many tries. Wait a minute.", password: true });
    return;
  }
  if (!shop.password) {
    res.status(403).json({
      error: "The shop owner has not set a password yet.",
      password: true,
    });
    return;
  }
  if (!passwordMatches(shop, req.body?.password)) {
    res.status(401).json({ error: "Wrong password.", password: true });
    return;
  }
  const expires = Date.now() + 12 * 60 * 60 * 1000;
  const body = Buffer.from(JSON.stringify({ domain: shop.domain, expires })).toString("base64url");
  const sig = crypto.createHmac("sha256", process.env.ADMIN_SECRET || "").update(body).digest("base64url");
  res.json({ ok: true, token: `${body}.${sig}` });
});

function readUnlock(token, domain) {
  const [body, sig] = String(token || "").split(".");
  if (!body || !sig || !process.env.ADMIN_SECRET) return false;
  const expected = crypto.createHmac("sha256", process.env.ADMIN_SECRET).update(body).digest("base64url");
  const left = Buffer.from(sig);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) return false;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    return payload.domain === domain && payload.expires > Date.now();
  } catch {
    return false;
  }
}

function requireAdmin(req, res, next) {
  const expected = process.env.ADMIN_SECRET || "";
  const provided = req.get("x-tase-admin-secret") || "";
  if (!expected || provided !== expected) {
    res.status(401).json({ error: "Unauthorized." });
    return;
  }
  next();
}

app.get("/privacy", (req, res) => {
  res.type("html").send(privacyPage(shopConfig(requestedShop(req))));
});

app.get("/guide", (req, res) => {
  res.type("html").send(guidePage(publicSettings(requestedShop(req), requestOrigin(req))));
});

function adminDomain(req) {
  const domain = normalizeDomain(req.query.shop || req.body?.shop || req.body?.domain || "");
  if (!domain) {
    const error = new Error("Shop domain is required.");
    error.status = 400;
    throw error;
  }
  return domain;
}

app.get("/api/admin/settings", requireAdmin, async (req, res) => {
  try {
    res.json(await adminSettings(adminDomain(req), requestOrigin(req)));
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message });
  }
});

app.put("/api/admin/settings", requireAdmin, async (req, res) => {
  try {
    const domain = adminDomain(req);
    res.json(await updateSettings(req.body || {}, domain, requestOrigin(req)));
  } catch (error) {
    res.status(error.status || 500).json({
      error: error.message,
      errors: error.errors || {},
    });
  }
});

app.get("/api/admin/builds", requireAdmin, async (req, res) => {
  try {
    const domain = adminDomain(req);
    await prepareStorage(domain);
    res.json(await buildStatus(domain, requestOrigin(req)));
  } catch (error) {
    res.status(error.status || 500).json({ error: error.message });
  }
});

app.post("/api/admin/builds", requireAdmin, async (req, res) => {
  try {
    const body = req.body || {};
    res.status(202).json(await startBuild(adminDomain(req), body, requestOrigin(req)));
  } catch (error) {
    res.status(error.status || 500).json({
      error: error.message,
      errors: error.errors || {},
    });
  }
});

app.get("/api/admin/builds/file", requireAdmin, async (req, res) => {
  try {
    const domain = adminDomain(req);
    const kind = req.query.kind === "apk" ? "apk" : "aab";
    const filename = `${packageDownloadName(domain)}.${kind}`;
    const result = await beginDownload(domain, kind, filename);
    if (!result) {
      res.status(404).json({ error: "The app file is not ready." });
      return;
    }
    if (result.url) {
      res.json({ url: result.url });
      return;
    }
    res.download(result.path, filename, (error) => {
      if (!error) consumeLocalDownload(domain, kind);
    });
  } catch (error) {
    if (!res.headersSent) res.status(error.status || 500).json({ error: error.message });
  }
});

if (!process.env.VERCEL) {
  setInterval(() => {
    sweepReleases().catch(() => {});
  }, 60 * 1000).unref();
}

function packageDownloadName(domain) {
  return domain.replace(/\.myshopify\.com$/, "").replace(/[^a-z0-9.-]/gi, "-");
}

app.post("/api/admin/compliance", requireAdmin, (req, res) => {
  const topic = req.body?.topic;
  const domain = normalizeDomain(req.body?.shop || "");
  if (topic === "shop/redact") {
    eraseShop(domain).catch(() => {});
  } else if (topic === "app/uninstalled" && domain) {
    updateSettings({ access: "frozen" }, domain).catch(() => {});
  }
  res.json({ ok: true });
});

function blockIfLocked(req, res, next) {
  const shop = req.taseShop || shopConfig(requestedShop(req));
  if (!passwordRequired(shop)) {
    next();
    return;
  }
  const token = req.get("x-tase-unlock") || "";
  if (!readUnlock(token, shop.domain)) {
    res.status(401).json({ error: "Enter the shop password.", password: true });
    return;
  }
  next();
}

function blockIfFrozen(req, res, next) {
  const shop = shopConfig(requestedShop(req));
  req.taseShop = shop;
  if (shop.access === "frozen") {
    res.status(403).json({
      error: "This shop is paused.",
      access: "frozen",
    });
    return;
  }
  next();
}

app.get("/api/mobile/v1/products", blockIfFrozen, blockIfLocked, async (req, res) => {
  try {
    const shop = requireShop(req, res);
    if (!shop) return;
    const data = await storefront(
      shop,
      `query Products { products(first: 24, sortKey: BEST_SELLING) { edges { node { ${productFields} } } } }`,
    );
    res.json({
      products: (data.products?.edges || []).map((edge) => mapProduct(edge.node)),
    });
  } catch (error) {
    res.status(error.status || 502).json({ error: error.message });
  }
});

app.get("/api/mobile/v1/products/:id", blockIfFrozen, blockIfLocked, async (req, res) => {
  try {
    const shop = requireShop(req, res);
    if (!shop) return;
    const id = decodeURIComponent(req.params.id);
    const data = await storefront(
      shop,
      `query Product($id: ID!) { product(id: $id) { ${productFields} } }`,
      { id },
    );
    if (!data.product) {
      res.status(404).json({ error: "Product not found." });
      return;
    }
    res.json({ product: mapProduct(data.product) });
  } catch (error) {
    res.status(error.status || 502).json({ error: error.message });
  }
});

app.post("/api/mobile/v1/cart", blockIfFrozen, blockIfLocked, async (req, res) => {
  try {
    const shop = requireShop(req, res);
    if (!shop) return;
    const lines = Array.isArray(req.body?.lines) ? req.body.lines : [];
    const data = await storefront(
      shop,
      `mutation CartCreate($input: CartInput!) {
        cartCreate(input: $input) {
          cart { ${cartFields} }
          userErrors { field message }
        }
      }`,
      {
        input: {
          lines: lines.map((line) => ({
            merchandiseId: line.merchandiseId,
            quantity: Number(line.quantity || 1),
          })),
        },
      },
    );
    const payload = data.cartCreate;
    if (payload.userErrors?.length) {
      res.status(400).json({ error: payload.userErrors.map((item) => item.message).join("; ") });
      return;
    }
    res.json({ cart: mapCart(payload.cart) });
  } catch (error) {
    res.status(error.status || 502).json({ error: error.message });
  }
});

app.post("/api/mobile/v1/cart/lines", blockIfFrozen, blockIfLocked, async (req, res) => {
  try {
    const shop = requireShop(req, res);
    if (!shop) return;
    const { cartId, merchandiseId, quantity } = req.body || {};
    if (!cartId || !merchandiseId) {
      res.status(400).json({ error: "cartId and merchandiseId are required." });
      return;
    }
    const data = await storefront(
      shop,
      `mutation CartLinesAdd($cartId: ID!, $lines: [CartLineInput!]!) {
        cartLinesAdd(cartId: $cartId, lines: $lines) {
          cart { ${cartFields} }
          userErrors { field message }
        }
      }`,
      {
        cartId,
        lines: [{ merchandiseId, quantity: Number(quantity || 1) }],
      },
    );
    const payload = data.cartLinesAdd;
    if (payload.userErrors?.length) {
      res.status(400).json({ error: payload.userErrors.map((item) => item.message).join("; ") });
      return;
    }
    res.json({ cart: mapCart(payload.cart) });
  } catch (error) {
    res.status(error.status || 502).json({ error: error.message });
  }
});

app.get("/api/mobile/v1/cart/:id", blockIfFrozen, blockIfLocked, async (req, res) => {
  try {
    const shop = requireShop(req, res);
    if (!shop) return;
    const id = decodeURIComponent(req.params.id);
    const data = await storefront(
      shop,
      `query Cart($id: ID!) { cart(id: $id) { ${cartFields} } }`,
      { id },
    );
    if (!data.cart) {
      res.status(404).json({ error: "Cart not found." });
      return;
    }
    res.json({ cart: mapCart(data.cart) });
  } catch (error) {
    res.status(error.status || 502).json({ error: error.message });
  }
});

if (!process.env.VERCEL) {
  app.listen(port, () => {
    console.log(`Tase server listening on http://localhost:${port}`);
    publishLocalShops().catch(() => {});
  });
}

export default app;
