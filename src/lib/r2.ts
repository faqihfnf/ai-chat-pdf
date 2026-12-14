import "server-only";
import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { requireEnv } from "@/lib/require-env";

const UPLOAD_URL_TTL_SECONDS = 10 * 60;
const DOWNLOAD_URL_TTL_SECONDS = 15 * 60;

let client: S3Client | undefined;

// Created on first use so builds and pages that never touch storage work without R2 env vars.
function getClient() {
  client ??= new S3Client({
    region: "auto",
    endpoint: `https://${requireEnv("R2_ACCOUNT_ID")}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: requireEnv("R2_ACCESS_KEY_ID"),
      secretAccessKey: requireEnv("R2_SECRET_ACCESS_KEY"),
    },
    // The SDK's default CRC32 checksums would put a checksum of an empty body into
    // presigned PUT URLs, which makes every browser upload fail.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  return client;
}

function bucket() {
  return requireEnv("R2_BUCKET");
}

export function buildDocumentKey(userId: string, chatId: string) {
  return `documents/${userId}/${chatId}.pdf`;
}

// Short-lived files of a server-side tool run. A lifecycle rule on the tmp/ prefix
// removes them after a day.
export function buildToolKey(userId: string, runId: string, part: "input" | "output") {
  return `tmp/${userId}/${runId}/${part}.pdf`;
}

// Content type and length are signed, so R2 rejects a PUT that sends anything else.
export function createUploadUrl({ key, contentType, contentLength }: { key: string; contentType: string; contentLength: number }) {
  return getSignedUrl(getClient(), new PutObjectCommand({ Bucket: bucket(), Key: key, ContentType: contentType, ContentLength: contentLength }), {
    expiresIn: UPLOAD_URL_TTL_SECONDS,
    // Without this the presigner leaves content-type out of the signature.
    signableHeaders: new Set(["content-type"]),
  });
}

export function createDownloadUrl(key: string, fileName: string) {
  return getSignedUrl(
    getClient(),
    new GetObjectCommand({
      Bucket: bucket(),
      Key: key,
      ResponseContentType: "application/pdf",
      ResponseContentDisposition: `inline; filename*=UTF-8''${encodeURIComponent(fileName)}`,
    }),
    { expiresIn: DOWNLOAD_URL_TTL_SECONDS },
  );
}

// Returns null when the object does not exist.
export async function getObjectInfo(key: string) {
  try {
    const head = await getClient().send(new HeadObjectCommand({ Bucket: bucket(), Key: key }));
    return { size: head.ContentLength ?? 0, contentType: head.ContentType };
  } catch (error) {
    if (error instanceof Error && (error.name === "NotFound" || error.name === "NoSuchKey")) return null;
    throw error;
  }
}

export async function getObjectBytes(key: string, range?: { start: number; end: number }) {
  const res = await getClient().send(
    new GetObjectCommand({ Bucket: bucket(), Key: key, Range: range ? `bytes=${range.start}-${range.end}` : undefined }),
  );
  if (!res.Body) throw new Error(`Empty body for ${key}`);
  return res.Body.transformToByteArray();
}

export async function deleteObject(key: string) {
  await getClient().send(new DeleteObjectCommand({ Bucket: bucket(), Key: key }));
}

export async function putObject(key: string, body: Uint8Array, contentType: string) {
  await getClient().send(new PutObjectCommand({ Bucket: bucket(), Key: key, Body: body, ContentType: contentType }));
}
