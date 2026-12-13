import type { ActionFunctionArgs, HeadersFunction, LoaderFunctionArgs } from "react-router";
import { useFetcher, useLoaderData } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { OPEN_SHOP_PLAN, authenticate } from "../shopify.server";
import { connectShop, shopQuery, taseFetch } from "../tase.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin, billing, session } = await authenticate.admin(request);
  await connectShop(admin, session.shop);
  let subscriptionActive = false;
  try {
    const check = await billing.check({
      plans: [OPEN_SHOP_PLAN],
      isTest: process.env.NODE_ENV !== "production",
    });
    subscriptionActive = check.hasActivePayment;
  } catch {
    subscriptionActive = false;
  }
  const settings = await taseFetch(`/api/admin/settings?${shopQuery(session.shop)}`, {
    method: "PUT",
    body: JSON.stringify({ shop: session.shop, subscriptionActive }),
  });
  let productCount: number | null = null;
  try {
    const response = await admin.graphql(
      `#graphql
        query taseProductCount { productsCount { count } }`,
    );
    const json = await response.json();
    productCount = json.data?.productsCount?.count ?? null;
  } catch {
    productCount = null;
  }
  return {
    settings,
    productCount,
    privacyUrl: settings.privacyUrl || `${process.env.TASE_API_URL || "http://localhost:8787"}/privacy`,
    guideUrl: `${process.env.TASE_API_URL || "http://localhost:8787"}/guide`,
  };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const form = await request.formData();
  const access = form.get("access") === "frozen" ? "frozen" : "active";
  const settings = await taseFetch(`/api/admin/settings?${shopQuery(session.shop)}`, {
    method: "PUT",
    body: JSON.stringify({ shop: session.shop, access }),
  });
  return { settings };
};

export default function Index() {
  const data = useLoaderData<typeof loader>();
  const fetcher = useFetcher<typeof action>();
  const settings = fetcher.data?.settings ?? data.settings;
  const paused = settings.access === "frozen";

  return (
    <s-page heading="Tase">
      <s-button slot="primary-action" href="/app/brand">Edit brand</s-button>
      <s-section heading="Shop">
        <s-stack direction="block" gap="base">
          <s-paragraph>
            <s-text type="strong">{settings.name}</s-text>
            {settings.domain ? ` · ${settings.domain}` : ""}
          </s-paragraph>
          <s-stack direction="inline" gap="base">
            <s-badge tone={settings.configured ? "success" : "warning"}>
              {settings.configured ? "Connected" : "Not connected"}
            </s-badge>
            <s-badge tone={paused ? "critical" : "success"}>{paused ? "Paused" : "Active"}</s-badge>
            <s-badge>{settings.passwordRequired ? "Password on" : "Password off"}</s-badge>
          </s-stack>
          {settings.tokenError && <s-banner tone="critical">{settings.tokenError}</s-banner>}
          <s-paragraph>
            {data.productCount === null
              ? "Product count is unavailable until the app is installed with product access."
              : `${data.productCount} products in this shop.`}
          </s-paragraph>
          <s-paragraph>Android package: {settings.packageName}</s-paragraph>
          <s-button
            {...(paused ? {} : { tone: "critical" as const })}
            onClick={() => fetcher.submit({ access: paused ? "active" : "frozen" }, { method: "POST" })}
            {...(fetcher.state !== "idle" ? { loading: true } : {})}
          >
            {paused ? "Resume shop" : "Pause shop"}
          </s-button>
        </s-stack>
      </s-section>
      <s-section slot="aside" heading="Plan">
        <s-paragraph>
          Building the Android app is free. Customers enter a shop password to open it. The Open shop plan turns that password off.
        </s-paragraph>
        <s-link href="/app/access">Password and plan</s-link>
      </s-section>
      <s-section slot="aside" heading="Links">
        <s-stack direction="block" gap="base">
          <s-link href="/app/play">Play Console guide</s-link>
          <s-link href={data.privacyUrl} target="_blank">Privacy policy</s-link>
          <s-link href={data.guideUrl} target="_blank">Open the guide in a browser</s-link>
        </s-stack>
      </s-section>
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
