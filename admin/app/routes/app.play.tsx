import { useEffect, useState } from "react";
import type { ActionFunctionArgs, HeadersFunction, LoaderFunctionArgs } from "react-router";
import { useFetcher, useLoaderData } from "react-router";
import { useAppBridge } from "@shopify/app-bridge-react";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import { TaseRequestError, shopQuery, taseFetch } from "../tase.server";

type PlaySettings = {
  name: string;
  contactEmail?: string;
  privacyUrl?: string;
  password?: string;
  passwordDisabled?: boolean;
};

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const settings = (await taseFetch(`/api/admin/settings?${shopQuery(session.shop)}`)) as PlaySettings;
  return { settings };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const form = await request.formData();
  try {
    const settings = (await taseFetch(`/api/admin/settings?${shopQuery(session.shop)}`, {
      method: "PUT",
      body: JSON.stringify({ shop: session.shop, contactEmail: form.get("contactEmail") }),
    })) as PlaySettings;
    return { settings, errors: {} as Record<string, string> };
  } catch (error) {
    const errors = error instanceof TaseRequestError ? error.errors : {};
    return {
      settings: null,
      errors: { form: error instanceof Error ? error.message : "Could not save.", ...errors },
    };
  }
};

export default function PlayGuide() {
  const loaded = useLoaderData<typeof loader>().settings;
  const fetcher = useFetcher<typeof action>();
  const shopify = useAppBridge();
  const saved = fetcher.data?.settings ?? loaded;
  const [email, setEmail] = useState(loaded.contactEmail || "");
  const errors: Record<string, string> = fetcher.data?.errors ?? {};
  const privacyUrl = saved.privacyUrl || "";

  useEffect(() => {
    if (fetcher.data?.settings) {
      setEmail(fetcher.data.settings.contactEmail || "");
      shopify.toast.show("Contact email saved");
    }
  }, [fetcher.data, shopify]);

  return (
    <s-page heading="Play Console">
      <s-section heading="Upload from your own account">
        <s-paragraph>
          Tase does not submit the app. You upload the Android App Bundle to your own Google Play Console.
        </s-paragraph>
      </s-section>

      <s-section heading="Privacy policy">
        <s-stack direction="block" gap="base">
          <s-paragraph>
            Paste this https link into Play Console. The page names {saved.name || "this shop"} and the contact email below.
          </s-paragraph>
          <s-text-field label="Privacy policy URL" value={privacyUrl} readOnly />
          <s-email-field
            label="Contact email"
            name="contactEmail"
            value={email}
            error={errors.contactEmail || undefined}
            details="Shown on this shop's privacy policy."
            onInput={(event) => setEmail(event.currentTarget.value)}
          />
          {errors.form && !errors.contactEmail && <s-banner tone="critical">{errors.form}</s-banner>}
          <s-button
            variant="primary"
            loading={fetcher.state !== "idle"}
            onClick={() => fetcher.submit({ contactEmail: email }, { method: "POST" })}
          >
            Save email
          </s-button>
        </s-stack>
      </s-section>

      <s-section heading="Checklist">
        <s-unordered-list>
          <s-list-item>Data safety: no card numbers, no customer account, orders and payment stay on Shopify, checkout opens on Shopify's website.</s-list-item>
          <s-list-item>Data safety: the app does not use location, contacts, or the camera.</s-list-item>
          <s-list-item>
            App access: if the shop password is on, paste the password from the Access page. If it is off, say that no password is required.
          </s-list-item>
          <s-list-item>Use the real shop name, real products, and a real icon. Do not submit an empty or "coming soon" listing.</s-list-item>
          <s-list-item>Store listing: short description, full description, icon, phone screenshots, and a content rating. This is a normal shop, with no violence or gambling.</s-list-item>
          <s-list-item>Payments: these are physical goods. Checkout is on Shopify, so Google Play Billing is not used.</s-list-item>
          <s-list-item>Permissions: the app asks only for internet.</s-list-item>
          <s-list-item>Download the AAB from Build and upload it in your own Play Console. The package name cannot change after the first upload.</s-list-item>
        </s-unordered-list>
      </s-section>
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
