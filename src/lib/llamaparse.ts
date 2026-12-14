import "server-only";
import type { ParsedPage } from "@/lib/rag/chunk";
import { requireEnv } from "@/lib/require-env";

const API_URL = "https://api.cloud.llamaindex.ai/api/v2/parse";
// cost_effective handles text PDFs and OCR for scans; agentic is pricier but better on complex tables.
const DEFAULT_TIER = "cost_effective";
/** Pages parsed per document; later pages are ignored to bound cost and ingest time. */
export const MAX_PARSE_PAGES = 50;

export type ParseJob = { status: "pending" } | { status: "completed"; pages: ParsedPage[] } | { status: "failed"; error: string };

function headers() {
  return { Authorization: `Bearer ${requireEnv("LLAMA_CLOUD_API_KEY")}`, "Content-Type": "application/json" };
}

async function readError(res: Response) {
  const text = await res.text().catch(() => "");
  return `LlamaParse HTTP ${res.status}: ${text.slice(0, 300)}`;
}

// Starts a parse job for a PDF LlamaParse can download (a presigned R2 URL) and returns its id.
export async function startParseJob(sourceUrl: string) {
  const res = await fetch(API_URL, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({
      source_url: sourceUrl,
      tier: process.env.LLAMA_PARSE_TIER || DEFAULT_TIER,
      version: "latest",
      page_ranges: { max_pages: MAX_PARSE_PAGES },
      // Pipe tables keep rows on separate lines, which the chunker splits cleanly.
      output_options: { markdown: { tables: { output_tables_as_markdown: true, compact_markdown_tables: true } } },
    }),
  });
  if (!res.ok) throw new Error(await readError(res));
  const job = (await res.json()) as { id?: string };
  if (!job.id) throw new Error("LlamaParse did not return a job id");
  return job.id;
}

type JobResponse = {
  job?: { status?: string; error_message?: string | null };
  markdown?: { pages?: { page_number: number; markdown?: string; success?: boolean }[] };
};

export async function getParseJob(jobId: string): Promise<ParseJob> {
  const res = await fetch(`${API_URL}/${encodeURIComponent(jobId)}?expand=markdown`, { headers: headers(), cache: "no-store" });
  if (!res.ok) throw new Error(await readError(res));
  const body = (await res.json()) as JobResponse;
  const status = body.job?.status;

  if (status === "COMPLETED") {
    const pages = (body.markdown?.pages ?? [])
      .filter((page) => page.success !== false && page.markdown?.trim())
      .map((page) => ({ pageNumber: page.page_number, markdown: page.markdown as string }));
    if (pages.length === 0) return { status: "failed", error: "No readable text was found in this PDF." };
    return { status: "completed", pages };
  }
  if (status === "FAILED" || status === "CANCELLED") {
    return { status: "failed", error: body.job?.error_message || `Parse job ${status.toLowerCase()}` };
  }
  return { status: "pending" };
}
