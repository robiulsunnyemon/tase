type FieldErrors = Record<string, string>;

export class TaseRequestError extends Error {
  errors: FieldErrors;

  constructor(message: string, errors: FieldErrors = {}) {
    super(message);
    this.errors = errors;
  }
}

function apiBase() {
  return process.env.TASE_API_URL || "http://localhost:8787";
}

export async function taseFetch(path: string, init: RequestInit = {}) {
  const response = await fetch(`${apiBase()}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      "x-tase-admin-secret": process.env.TASE_ADMIN_SECRET || "",
      ...(init.headers || {}),
    },
  });
  const text = await response.text();
  const body = text ? JSON.parse(text) : {};
  if (!response.ok) {
    throw new TaseRequestError(body.error || "The Tase server could not complete that request.", body.errors || {});
  }
  return body;
}

export function shopQuery(shop: string) {
  return `shop=${encodeURIComponent(shop)}`;
}

export async function notifyCompliance(topic: string, shop: string) {
  await taseFetch("/api/admin/compliance", {
    method: "POST",
    body: JSON.stringify({ topic, shop }),
  });
}

type AdminClient = {
  graphql: (query: string, options?: { variables?: Record<string, unknown> }) => Promise<Response>;
};

export async function connectShop(admin: AdminClient, shop: string) {
  const settings = await taseFetch(`/api/admin/settings?${shopQuery(shop)}`);
  if (settings.configured && settings.domain === shop) return settings;

  const response = await admin.graphql(
    `#graphql
      mutation taseStorefrontToken {
        storefrontAccessTokenCreate(input: { title: "Tase" }) {
          storefrontAccessToken { accessToken }
          userErrors { message }
        }
      }`,
  );
  const json = await response.json();
  const payload = json.data?.storefrontAccessTokenCreate;
  const token = payload?.storefrontAccessToken?.accessToken as string | undefined;
  const message = payload?.userErrors?.map((error: { message: string }) => error.message).join("; ");
  if (!token) {
    return { ...settings, tokenError: message || "Could not create a Storefront token." };
  }

  return taseFetch(`/api/admin/settings?${shopQuery(shop)}`, {
    method: "PUT",
    body: JSON.stringify({ shop, domain: shop, token, tokenType: "public" }),
  });
}
