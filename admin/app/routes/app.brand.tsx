import { useEffect, useState } from "react";
import type { ActionFunctionArgs, HeadersFunction, LoaderFunctionArgs } from "react-router";
import { useFetcher, useLoaderData } from "react-router";
import { useAppBridge } from "@shopify/app-bridge-react";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import { TaseRequestError, shopQuery, taseFetch } from "../tase.server";

const fonts = ["Inter", "Manrope", "Outfit", "Poppins", "Nunito", "Playfair Display"] as const;

type Settings = {
  name: string;
  primaryColor: string;
  logoUrl: string;
  font?: string;
};

function hexColor(value: string) {
  const next = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(next)) return next;
  if (/^[0-9a-fA-F]{6}$/.test(next)) return `#${next}`;
  return "#111111";
}

function fontStack(font: string) {
  if (font === "Playfair Display") return '"Playfair Display", Georgia, serif';
  return `"${font}", Inter, system-ui, sans-serif`;
}

function PhonePreview({ name, color, logoUrl, font }: { name: string; color: string; logoUrl: string; font: string }) {
  const brand = hexColor(color);
  const stack = fontStack(font);
  const screenWidth = 220;
  const screenHeight = Math.round((screenWidth * 20) / 9);
  return (
    <div style={{ display: "flex", justifyContent: "center", padding: "6px 10px 10px 4px" }}>
      <div style={{ position: "relative", width: screenWidth + 14 }}>
        <div style={{ position: "absolute", right: -2, top: 118, width: 3, height: 54, borderRadius: 2, background: "linear-gradient(90deg, #c8ccd2, #f7f8f9)" }} />
        <div
          aria-hidden="true"
          style={{
            borderRadius: 32,
            padding: 5,
            background: "linear-gradient(180deg, #f7f7f8 0%, #d9dce1 45%, #f4f5f7 100%)",
            boxShadow: "0 16px 34px rgba(20, 22, 26, 0.22), inset 0 1px 0 #ffffff, inset 0 0 0 1px #b7bcc4",
          }}
        >
          <div
            style={{
              position: "relative",
              height: screenHeight,
              overflow: "hidden",
              borderRadius: 27,
              background: "#ffffff",
              boxShadow: "inset 0 0 0 2px #111214",
              fontFamily: stack,
              color: "#1a1a1a",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: 28, padding: "0 12px", fontSize: 11, fontWeight: 600 }}>
              <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <span>7:05</span>
                <span style={{ width: 8, height: 8, borderRadius: "50%", border: "1.5px solid #1a1a1a" }} />
              </span>
              <span style={{ width: 28 }} />
              <span style={{ display: "flex", alignItems: "center", gap: 3 }}>
                <svg width="14" height="10" viewBox="0 0 14 10" aria-hidden="true">
                  <rect x="0" y="6" width="2" height="4" rx="0.4" fill="#1a1a1a" />
                  <rect x="3" y="4" width="2" height="6" rx="0.4" fill="#1a1a1a" />
                  <rect x="6" y="2" width="2" height="8" rx="0.4" fill="#1a1a1a" />
                  <rect x="9" y="0" width="2" height="10" rx="0.4" fill="#1a1a1a" />
                </svg>
                <svg width="13" height="10" viewBox="0 0 13 10" aria-hidden="true">
                  <path d="M6.5 2.2c1.6 0 3 .6 4.1 1.6l.8-.9A7.2 7.2 0 0 0 6.5.8 7.2 7.2 0 0 0 1.6 2.9l.8.9A5.8 5.8 0 0 1 6.5 2.2Z" fill="#1a1a1a" />
                  <path d="M6.5 4.8c.9 0 1.7.3 2.3.9l.8-.9a4.4 4.4 0 0 0-6.2 0l.8.9c.6-.6 1.4-.9 2.3-.9Z" fill="#1a1a1a" />
                  <circle cx="6.5" cy="8.2" r="1.1" fill="#1a1a1a" />
                </svg>
                <svg width="18" height="10" viewBox="0 0 18 10" aria-hidden="true">
                  <rect x="0.5" y="0.5" width="14" height="9" rx="1.6" fill="none" stroke="#1a1a1a" />
                  <rect x="2" y="2" width="9" height="6" rx="0.6" fill="#1a1a1a" />
                  <rect x="15.2" y="3" width="1.4" height="4" rx="0.4" fill="#1a1a1a" />
                </svg>
              </span>
            </div>
            <div
              style={{
                position: "absolute",
                top: 8,
                left: "50%",
                zIndex: 3,
                width: 14,
                height: 14,
                borderRadius: "50%",
                transform: "translateX(-50%)",
                background: "radial-gradient(circle at 38% 32%, #6d7684 0%, #1a1d24 36%, #050506 62%)",
                boxShadow: "0 0 0 3px #0c0d10, 0 0 0 4px rgba(255,255,255,0.85)",
              }}
            />
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "2px 12px 8px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                {logoUrl ? (
                  <img src={logoUrl} alt="" style={{ width: 22, height: 22, objectFit: "cover", borderRadius: 6, background: "#f2f2f2" }} />
                ) : null}
                <div style={{ fontSize: 16, fontWeight: 650, lineHeight: 1.2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name || "Shop name"}</div>
              </div>
              <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 7h15l-1.5 9h-12L6 7Zm0 0L5 4H2" fill="none" stroke={brand} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, padding: "0 10px 40px" }}>
              {["Linen shirt", "Ceramic cup"].map((title) => (
                <div key={title} style={{ overflow: "hidden", borderRadius: 16, background: "#f6f6f4" }}>
                  <div style={{ height: 72, background: "linear-gradient(180deg, #e7e6e1, #d4d3cd)" }} />
                  <div style={{ padding: "8px 8px 10px" }}>
                    <div style={{ fontSize: 12, fontWeight: 600, lineHeight: 1.3 }}>{title}</div>
                    <div style={{ marginTop: 4, color: brand, fontSize: 12, fontWeight: 650 }}>USD 24.00</div>
                  </div>
                </div>
              ))}
            </div>
            <div style={{ position: "absolute", right: 0, bottom: 0, left: 0, display: "grid", gridTemplateColumns: "repeat(4, 1fr)", borderTop: "1px solid #e4e4e4", background: "#ffffff", padding: "6px 0 8px", fontSize: 9, textAlign: "center" }}>
              {[
                ["Home", true],
                ["Cart", false],
                ["Order", false],
                ["Settings", false],
              ].map(([label, selected]) => (
                <div key={String(label)} style={{ color: selected ? brand : "#6b6b6b", fontWeight: selected ? 700 : 500 }}>
                  {label}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  return taseFetch(`/api/admin/settings?${shopQuery(session.shop)}`);
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const form = await request.formData();
  try {
    const settings = await taseFetch(`/api/admin/settings?${shopQuery(session.shop)}`, {
      method: "PUT",
      body: JSON.stringify({
        shop: session.shop,
        name: form.get("name"),
        primaryColor: form.get("primaryColor"),
        logoUrl: form.get("logoUrl"),
        font: form.get("font"),
      }),
    });
    return { settings, errors: {} as Record<string, string> };
  } catch (error) {
    const errors = error instanceof TaseRequestError ? error.errors : {};
    const message = error instanceof Error ? error.message : "Could not save.";
    return { settings: null, errors: { form: message, ...errors } };
  }
};

export default function Brand() {
  const loaded = useLoaderData<typeof loader>() as Settings;
  const fetcher = useFetcher<typeof action>();
  const shopify = useAppBridge();
  const saved = (fetcher.data?.settings ?? loaded) as Settings;
  const savedFont = fonts.includes(saved.font as (typeof fonts)[number]) ? saved.font! : "Inter";
  const [name, setName] = useState(loaded.name);
  const [primaryColor, setPrimaryColor] = useState(loaded.primaryColor);
  const [logoUrl, setLogoUrl] = useState(loaded.logoUrl);
  const [font, setFont] = useState(fonts.includes(loaded.font as (typeof fonts)[number]) ? loaded.font! : "Inter");
  const errors = fetcher.data?.errors ?? {};
  const dirty = name !== saved.name || primaryColor !== saved.primaryColor || logoUrl !== saved.logoUrl || font !== savedFont;

  useEffect(() => {
    if (!fetcher.data?.settings) return;
    const next = fetcher.data.settings as Settings;
    setName(next.name);
    setPrimaryColor(next.primaryColor);
    setLogoUrl(next.logoUrl);
    setFont(fonts.includes(next.font as (typeof fonts)[number]) ? next.font! : "Inter");
    shopify.toast.show("Brand saved");
  }, [fetcher.data, shopify]);

  useEffect(() => {
    const bar = document.getElementById("brand-save-bar") as (HTMLElement & { show?: () => void; hide?: () => void }) | null;
    if (!bar) return;
    if (dirty) bar.show?.();
    else bar.hide?.();
  }, [dirty]);

  useEffect(() => {
    const saveButton = document.getElementById("brand-save");
    const discardButton = document.getElementById("brand-discard");
    const onSave = () => {
      fetcher.submit({ name, primaryColor, logoUrl, font }, { method: "POST" });
    };
    const onDiscard = () => {
      setName(saved.name);
      setPrimaryColor(saved.primaryColor);
      setLogoUrl(saved.logoUrl);
      setFont(savedFont);
    };
    saveButton?.addEventListener("click", onSave);
    discardButton?.addEventListener("click", onDiscard);
    return () => {
      saveButton?.removeEventListener("click", onSave);
      discardButton?.removeEventListener("click", onDiscard);
    };
  }, [fetcher, font, logoUrl, name, primaryColor, saved, savedFont]);

  return (
    <s-page heading="Brand">
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Inter:wght@500;700&family=Manrope:wght@500;700&family=Nunito:wght@500;700&family=Outfit:wght@500;700&family=Playfair+Display:wght@600;700&family=Poppins:wght@500;700&display=swap"
      />
      <ui-save-bar id="brand-save-bar">
        <button variant="primary" id="brand-save" type="button">Save</button>
        <button id="brand-discard" type="button">Discard</button>
      </ui-save-bar>
      <s-section heading="App appearance">
        <s-stack direction="block" gap="base">
          <s-paragraph>The shop name, color, font, and logo update the preview and the Android app.</s-paragraph>
          {errors.form && <s-banner tone="critical">{errors.form}</s-banner>}
          <s-text-field
            label="Shop name"
            name="name"
            value={name}
            error={errors.name || undefined}
            onInput={(event) => setName(event.currentTarget.value)}
          />
          <s-color-field
            label="Brand color"
            name="primaryColor"
            value={primaryColor}
            alpha={false}
            details="Used for the app header and prices."
            error={errors.primaryColor || undefined}
            onInput={(event) => setPrimaryColor(event.currentTarget.value)}
            onChange={(event) => setPrimaryColor(event.currentTarget.value)}
          />
          <s-select
            label="Font"
            name="font"
            value={font}
            details="Customers see this font in the Android app."
            error={errors.font || undefined}
            onChange={(event) => setFont(event.currentTarget.value)}
          >
            {fonts.map((item) => (
              <s-option key={item} value={item}>{item}</s-option>
            ))}
          </s-select>
          <s-text-field
            label="Logo URL"
            name="logoUrl"
            value={logoUrl}
            details="Optional https link. Leave empty to show no logo."
            error={errors.logoUrl || undefined}
            onInput={(event) => setLogoUrl(event.currentTarget.value)}
          />
        </s-stack>
      </s-section>
      <s-section slot="aside" heading="Preview">
        <PhonePreview name={name} color={primaryColor} logoUrl={logoUrl} font={font} />
      </s-section>
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
