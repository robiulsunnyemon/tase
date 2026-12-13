import { useEffect } from "react";
import type { ActionFunctionArgs, HeadersFunction, LoaderFunctionArgs } from "react-router";
import { useFetcher, useLoaderData } from "react-router";
import { useAppBridge } from "@shopify/app-bridge-react";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { OPEN_SHOP_PLAN, OPEN_SHOP_PRICE, authenticate } from "../shopify.server";
import { TaseRequestError, shopQuery, taseFetch } from "../tase.server";

function testCharge() {
  return process.env.NODE_ENV !== "production";
}

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { billing, session } = await authenticate.admin(request);
  let subscriptionActive = false;
  try {
    const check = await billing.check({ plans: [OPEN_SHOP_PLAN], isTest: testCharge() });
    subscriptionActive = check.hasActivePayment;
  } catch {
    subscriptionActive = false;
  }
  const settings = await taseFetch(`/api/admin/settings?${shopQuery(session.shop)}`, {
    method: "PUT",
    body: JSON.stringify({ shop: session.shop, subscriptionActive }),
  });
  return { settings, price: OPEN_SHOP_PRICE, testCharge: testCharge() };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { billing, session } = await authenticate.admin(request);
  const form = await request.formData();
  const intent = String(form.get("intent") || "");
  const isTest = testCharge();
  const appUrl = (process.env.SHOPIFY_APP_URL || new URL(request.url).origin).replace(/\/$/, "");

  if (intent === "subscribe") {
    await billing.request({
      plan: OPEN_SHOP_PLAN,
      isTest,
      returnUrl: `${appUrl}/app/access`,
    });
  }

  try {
    const query = shopQuery(session.shop);
    if (intent === "regenerate") {
      const settings = await taseFetch(`/api/admin/settings?${query}`, {
        method: "PUT",
        body: JSON.stringify({ shop: session.shop, regeneratePassword: true }),
      });
      return { settings, errors: {} as Record<string, string>, notice: "New password ready" };
    }
    if (intent === "passwordOff") {
      const check = await billing.check({ plans: [OPEN_SHOP_PLAN], isTest });
      const active = check.hasActivePayment;
      if (!active) {
        return {
          settings: null,
          errors: { form: "Pay the Open shop plan before turning the password off." },
          notice: "",
        };
      }
      const settings = await taseFetch(`/api/admin/settings?${query}`, {
        method: "PUT",
        body: JSON.stringify({ shop: session.shop, subscriptionActive: true, passwordDisabled: true }),
      });
      return { settings, errors: {} as Record<string, string>, notice: "Password turned off" };
    }
    if (intent === "passwordOn") {
      const settings = await taseFetch(`/api/admin/settings?${query}`, {
        method: "PUT",
        body: JSON.stringify({ shop: session.shop, passwordDisabled: false }),
      });
      return { settings, errors: {} as Record<string, string>, notice: "Password turned on" };
    }
    return { settings: null, errors: { form: "Unknown action." }, notice: "" };
  } catch (error) {
    const errors = error instanceof TaseRequestError ? error.errors : {};
    const message = error instanceof Error ? error.message : "Could not save.";
    return { settings: null, errors: { form: message, ...errors }, notice: "" };
  }
};

export default function Access() {
  const data = useLoaderData<typeof loader>();
  const fetcher = useFetcher<typeof action>();
  const shopify = useAppBridge();
  const settings = fetcher.data?.settings ?? data.settings;
  const errors = fetcher.data?.errors ?? {};
  const subscribed = Boolean(settings.subscriptionActive);
  const passwordOff = subscribed && settings.passwordDisabled;
  const busy = fetcher.state !== "idle";

  useEffect(() => {
    if (!fetcher.data?.notice) return;
    shopify.toast.show(fetcher.data.notice);
  }, [fetcher.data, shopify]);

  return (
    <s-page heading="Access">
      <s-section heading="Shop password">
        <s-stack direction="block" gap="base">
          <s-paragraph>
            Building the Android app is free. Tase creates this password. Customers type it to open the app, the same way a Shopify store password works.
          </s-paragraph>
          {errors.form && <s-banner tone="critical">{errors.form}</s-banner>}
          <s-text-field label="Shop password" name="password" value={settings.password || ""} readOnly />
          <s-paragraph>Share this password with customers. It is not stored inside the Android app.</s-paragraph>
          <s-button
            onClick={() => fetcher.submit({ intent: "regenerate" }, { method: "POST" })}
            {...(busy ? { loading: true } : {})}
          >
            Generate a new password
          </s-button>
        </s-stack>
      </s-section>
      <s-section slot="aside" heading="Open shop plan">
        <s-stack direction="block" gap="base">
          <s-paragraph>
            ${data.price} USD every 30 days, billed by Shopify. After this plan is active, you can turn the password off. Customers then open the Android app directly.
          </s-paragraph>
          {data.testCharge && (
            <s-paragraph>On a development store, Shopify marks this charge as a test. A card is not billed.</s-paragraph>
          )}
          <s-badge tone={subscribed ? "success" : "warning"}>{subscribed ? "Plan active" : "Plan not active"}</s-badge>
          <s-badge tone={passwordOff ? "success" : "warning"}>{passwordOff ? "Password off" : "Password on"}</s-badge>
          {!subscribed && (
            <s-button
              variant="primary"
              onClick={() => fetcher.submit({ intent: "subscribe" }, { method: "POST" })}
              {...(busy ? { loading: true } : {})}
            >
              Approve plan
            </s-button>
          )}
          {subscribed && !passwordOff && (
            <s-button
              onClick={() => fetcher.submit({ intent: "passwordOff" }, { method: "POST" })}
              {...(busy ? { loading: true } : {})}
            >
              Turn password off
            </s-button>
          )}
          {passwordOff && (
            <s-button
              onClick={() => fetcher.submit({ intent: "passwordOn" }, { method: "POST" })}
              {...(busy ? { loading: true } : {})}
            >
              Turn password on
            </s-button>
          )}
        </s-stack>
      </s-section>
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
