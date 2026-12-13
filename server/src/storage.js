import fs from "fs";
import { DeleteObjectCommand, PutObjectCommand, GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const downloadSeconds = 15 * 60;

let client;

export function r2Config() {
  const accountId = process.env.R2_ACCOUNT_ID || "";
  const accessKeyId = process.env.R2_ACCESS_KEY_ID || "";
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY || "";
  const bucket = process.env.R2_BUCKET || "";
  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) return null;
  return { accountId, accessKeyId, secretAccessKey, bucket };
}

function r2() {
  const config = r2Config();
  if (!config) return null;
  if (!client) {
    client = new S3Client({
      region: "auto",
      endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
    });
  }
  return { client, bucket: config.bucket };
}

export function objectKey(domain, kind) {
  const safe = String(domain).toLowerCase().replace(/[^a-z0-9.-]/g, "_");
  const name = kind === "apk" ? "app-release.apk" : "app-release.aab";
  return `shops/${safe}/latest/${name}`;
}

export async function uploadBuild(domain, kind, sourcePath) {
  const remote = r2();
  if (!remote) return "";
  const key = objectKey(domain, kind);
  const bytes = fs.statSync(sourcePath).size;
  await remote.client.send(
    new PutObjectCommand({
      Bucket: remote.bucket,
      Key: key,
      Body: fs.createReadStream(sourcePath),
      ContentLength: bytes,
      ContentType: "application/octet-stream",
    }),
  );
  return key;
}

export async function signedBuildUrl(key, filename) {
  const remote = r2();
  if (!remote || !key) return "";
  const safeName = String(filename || "app").replace(/[^a-z0-9.-]/gi, "-");
  return getSignedUrl(
    remote.client,
    new GetObjectCommand({
      Bucket: remote.bucket,
      Key: key,
      ResponseContentDisposition: `attachment; filename="${safeName}"`,
    }),
    { expiresIn: downloadSeconds },
  );
}

export async function putJson(key, value) {
  const remote = r2();
  if (!remote || !key) return;
  const body = Buffer.from(JSON.stringify(value));
  await remote.client.send(
    new PutObjectCommand({
      Bucket: remote.bucket,
      Key: key,
      Body: body,
      ContentLength: body.length,
      ContentType: "application/json",
    }),
  );
}

export async function getJson(key) {
  const remote = r2();
  if (!remote || !key) return null;
  try {
    const out = await remote.client.send(new GetObjectCommand({ Bucket: remote.bucket, Key: key }));
    return JSON.parse(await out.Body.transformToString());
  } catch (error) {
    const status = error?.$metadata?.httpStatusCode;
    if (status === 404 || error?.name === "NoSuchKey") return null;
    throw error;
  }
}

export async function deleteBuild(key) {
  const remote = r2();
  if (!remote || !key) return;
  await remote.client.send(new DeleteObjectCommand({ Bucket: remote.bucket, Key: key }));
}
