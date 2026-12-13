import { useEffect, useRef, useState } from "react";
import type { ActionFunctionArgs, HeadersFunction, LoaderFunctionArgs } from "react-router";
import { useFetcher, useLoaderData, useRevalidator } from "react-router";
import { boundary } from "@shopify/shopify-app-react-router/server";
import { authenticate } from "../shopify.server";
import { TaseRequestError, shopQuery, taseFetch } from "../tase.server";

type BuildFile = { kind: "aab" | "apk"; bytes?: number };
type HistoryItem = {
  id: string;
  status: string;
  format: string;
  packageName: string;
  finishedAt: string;
  error: string;
  files: BuildFile[];
};
type BuildState = {
  status: string;
  packageName: string;
  format: string;
  apiBase: string;
  error: string;
  progress: number;
  step: string;
  log: string;
  files: BuildFile[];
  history: HistoryItem[];
  storage: string;
  updatedAt: string;
};

const packagePattern = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/;

function fileLabel(format: string) {
  if (format === "apk") return "APK";
  if (format === "both") return "AAB and APK";
  return "AAB";
}

function sizeLabel(bytes?: number) {
  if (!bytes) return "";
  return ` (${(bytes / (1024 * 1024)).toFixed(1)} MB)`;
}

function when(value: string) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
}

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const query = shopQuery(session.shop);
  const [settings, build] = await Promise.all([
    taseFetch(`/api/admin/settings?${query}`),
    taseFetch(`/api/admin/builds?${query}`),
  ]);
  return { settings, build: build as BuildState };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const form = await request.formData();
  try {
    const build = await taseFetch(`/api/admin/builds?${shopQuery(session.shop)}`, {
      method: "POST",
      body: JSON.stringify({
        shop: session.shop,
        format: form.get("format"),
        packageName: form.get("packageName"),
      }),
    });
    return { build: build as BuildState, error: "", errors: {} as Record<string, string> };
  } catch (error) {
    const errors = error instanceof TaseRequestError ? error.errors : {};
    return {
      build: null,
      error: error instanceof Error ? error.message : "Could not start the build.",
      errors,
    };
  }
};

export default function BuildApp() {
  const data = useLoaderData<typeof loader>();
  const fetcher = useFetcher<typeof action>();
  const revalidator = useRevalidator();
  const submitted = fetcher.data?.build;
  const build = submitted && submitted.updatedAt > (data.build.updatedAt || "") ? submitted : data.build;
  const building = build.status === "building";
  const [format, setFormat] = useState(data.build.format || "aab");
  const [packageName, setPackageName] = useState(data.build.packageName || data.settings.packageName || "");
  const [clientError, setClientError] = useState("");
  const [logOpen, setLogOpen] = useState(data.build.status === "building");
  const logRef = useRef<HTMLPreElement>(null);
  const packageError = clientError || fetcher.data?.errors?.packageName || "";
  const showResult = build.status === "building" || build.status === "ready" || build.status === "failed";

  useEffect(() => {
    if (!building) return undefined;
    const timer = setInterval(() => revalidator.revalidate(), 2000);
    return () => clearInterval(timer);
  }, [building, revalidator]);

  useEffect(() => {
    if (build.status === "building") setLogOpen(true);
  }, [build.status]);

  useEffect(() => {
    if (!logOpen || !logRef.current) return;
    logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [build.log, logOpen]);

  function startBuild() {
    const next = packageName.trim().toLowerCase();
    if (!packagePattern.test(next) || next.length > 120) {
      setClientError("Use lowercase letters, numbers, and dots, like com.tase.shop. Each part must start with a letter.");
      return;
    }
    setClientError("");
    fetcher.submit({ format, packageName: next }, { method: "POST" });
  }

  return (
    <s-page heading="Build">
      <s-button
        slot="primary-action"
        variant="primary"
        onClick={startBuild}
        {...(building || fetcher.state !== "idle" ? { loading: true } : {})}
        {...(!data.settings.configured || building ? { disabled: true } : {})}
      >
        {building ? "Building" : "Build app"}
      </s-button>

      <s-section heading="Build settings">
        <s-stack direction="block" gap="base">
          <s-paragraph>
            Building is free. Choose the file and package name before the build starts. After the first Play upload, the package name cannot change.
          </s-paragraph>
          <s-choice-list
            label="App file"
            name="format"
            values={[format]}
            disabled={building}
            onChange={(event) => {
              const next = event.currentTarget.values?.[0];
              if (next === "aab" || next === "apk" || next === "both") setFormat(next);
            }}
          >
            <s-choice value="aab">Android App Bundle (AAB)</s-choice>
            <s-choice value="apk">APK</s-choice>
            <s-choice value="both">AAB and APK</s-choice>
          </s-choice-list>
          <s-text-field
            label="Package name"
            name="packageName"
            value={packageName}
            disabled={building}
            error={packageError || undefined}
            details="Use the suggested name, or replace it before you build. Play Console keeps the first uploaded name."
            onInput={(event) => {
              setPackageName(event.currentTarget.value);
              setClientError("");
            }}
          />
          <s-paragraph>The app will call {build.apiBase}.</s-paragraph>
          {fetcher.data?.error && !packageError && <s-banner tone="critical">{fetcher.data.error}</s-banner>}
        </s-stack>
      </s-section>

      {showResult && (
        <s-section heading="Latest build">
          <s-stack direction="block" gap="base">
            <s-stack direction="inline" gap="base">
              <s-badge tone={build.status === "ready" ? "success" : build.status === "failed" ? "critical" : "info"}>
                {build.status === "ready" ? "Ready" : build.status === "failed" ? "Failed" : "Building"}
              </s-badge>
              <s-text type="strong">{build.progress || 0}%</s-text>
              <s-text color="subdued">{build.step || fileLabel(build.format)}</s-text>
            </s-stack>
            <progress
              max={100}
              value={build.progress || 0}
              aria-label="Build progress"
              style={{ width: "100%" }}
            />
            <s-paragraph>
              {fileLabel(build.format)} · {build.packageName}
            </s-paragraph>
            {build.status === "failed" && build.error && <s-banner tone="critical">{build.error}</s-banner>}
            {build.status === "ready" && build.files?.length > 0 && (
              <s-stack direction="block" gap="base">
                <s-paragraph>
                  Only the latest file is kept. Download it and upload it to Play Console. The stored copy is removed after download.
                </s-paragraph>
                <s-stack direction="inline" gap="base">
                  {build.files?.some((file) => file.kind === "aab") && (
                    <s-button href="/app/build/download?kind=aab">Download AAB{sizeLabel(build.files.find((file) => file.kind === "aab")?.bytes)}</s-button>
                  )}
                  {build.files?.some((file) => file.kind === "apk") && (
                    <s-button href="/app/build/download?kind=apk">Download APK{sizeLabel(build.files.find((file) => file.kind === "apk")?.bytes)}</s-button>
                  )}
                </s-stack>
              </s-stack>
            )}
            {build.status === "ready" && !build.files?.length && (
              <s-banner tone="info">The stored file was removed after download. Build again if you need another copy.</s-banner>
            )}
            <s-button variant="tertiary" onClick={() => setLogOpen((open) => !open)}>
              {logOpen ? "Hide log" : "Show log"}
            </s-button>
            {logOpen && (
              <pre
                ref={logRef}
                style={{
                  margin: 0,
                  maxHeight: 240,
                  overflow: "auto",
                  whiteSpace: "pre-wrap",
                  fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
                  fontSize: 12,
                  lineHeight: 1.45,
                }}
              >
                {build.log || "Waiting for build output."}
              </pre>
            )}
          </s-stack>
        </s-section>
      )}

      <s-section heading="Build history">
        <s-stack direction="block" gap="base">
          <s-paragraph>Past builds keep the package name and the time. Only the latest file can be downloaded.</s-paragraph>
          {build.history?.length ? (
            <s-table>
              <s-table-header-row>
                <s-table-header listSlot="primary">Finished</s-table-header>
                <s-table-header listSlot="secondary">File</s-table-header>
                <s-table-header listSlot="labeled">Package name</s-table-header>
                <s-table-header listSlot="inline">Status</s-table-header>
              </s-table-header-row>
              <s-table-body>
                {build.history.map((item) => (
                  <s-table-row key={item.id}>
                    <s-table-cell>{when(item.finishedAt)}</s-table-cell>
                    <s-table-cell>{fileLabel(item.format)}</s-table-cell>
                    <s-table-cell>{item.packageName}</s-table-cell>
                    <s-table-cell>
                      <s-badge tone={item.status === "ready" ? "success" : "critical"}>
                        {item.status === "ready" ? "Ready" : "Failed"}
                      </s-badge>
                    </s-table-cell>
                  </s-table-row>
                ))}
              </s-table-body>
            </s-table>
          ) : (
            <s-paragraph>No builds for this shop yet.</s-paragraph>
          )}
        </s-stack>
      </s-section>
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
