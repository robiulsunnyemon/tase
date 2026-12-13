import type { LoaderFunctionArgs } from "react-router";
import { redirect } from "react-router";
import { authenticate } from "../shopify.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const url = new URL(request.url);
  const kind = url.searchParams.get("kind") === "apk" ? "apk" : "aab";
  const id = url.searchParams.get("id") || "";
  const query = new URLSearchParams({ shop: session.shop, kind });
  if (id) query.set("id", id);
  const response = await fetch(
    `${process.env.TASE_API_URL || "http://localhost:8787"}/api/admin/builds/file?${query}`,
    { headers: { "x-tase-admin-secret": process.env.TASE_ADMIN_SECRET || "" } },
  );
  if (!response.ok) {
    return new Response("The app file is not ready.", { status: response.status });
  }
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    const body = await response.json();
    if (!body?.url) return new Response("The app file is not ready.", { status: 404 });
    return redirect(body.url);
  }
  const filename = `${session.shop.replace(".myshopify.com", "")}.${kind}`;
  return new Response(response.body, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
};
