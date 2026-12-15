import "server-only";
import { env } from "@/env";

const API_URL = "https://api.ilovepdf.com/v1";
const STEP_TIMEOUT_MS = 120_000;

/** The compress tool is optional: without a key it reports itself as unavailable. */
export function isCompressAvailable() {
  return Boolean(env.ILOVEPDF_PUBLIC_KEY);
}

export const COMPRESSION_LEVELS = ["low", "recommended", "extreme"] as const;
export type CompressionLevel = (typeof COMPRESSION_LEVELS)[number];

async function call(step: string, url: string, init: RequestInit = {}) {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(STEP_TIMEOUT_MS) });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`iLovePDF ${step} failed (${res.status}): ${detail.slice(0, 300)}`);
  }
  return res;
}

// iLovePDF fetches the input itself from sourceUrl, so the PDF never passes through this
// function's request body, which Vercel caps at 4.5 MB. Returns the compressed PDF.
export async function compressPdfFromUrl({ sourceUrl, fileName, level }: { sourceUrl: string; fileName: string; level: CompressionLevel }) {
  const authRes = await call("auth", `${API_URL}/auth`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ public_key: env.ILOVEPDF_PUBLIC_KEY! }),
  });
  const { token } = (await authRes.json()) as { token: string };
  const headers = { Authorization: `Bearer ${token}` };

  const { server, task } = (await (await call("start", `${API_URL}/start/compress`, { headers })).json()) as { server: string; task: string };
  const workerUrl = `https://${server}/v1`;

  const uploadRes = await call("upload", `${workerUrl}/upload`, { method: "POST", headers, body: new URLSearchParams({ task, cloud_file: sourceUrl }) });
  const { server_filename } = (await uploadRes.json()) as { server_filename: string };

  await call("process", `${workerUrl}/process`, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ task, tool: "compress", compression_level: level, files: [{ server_filename, filename: fileName }] }),
  });

  const downloadRes = await call("download", `${workerUrl}/download/${task}`, { headers });
  return new Uint8Array(await downloadRes.arrayBuffer());
}
