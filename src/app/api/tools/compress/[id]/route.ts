import { and, eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { toolRuns } from "@/db/schema";
import { isChatId as isUuid } from "@/lib/chat-access";
import { COMPRESSION_LEVELS, compressPdfFromUrl, type CompressionLevel } from "@/lib/ilovepdf";
import { buildToolKey, createDownloadUrl, deleteObject, getObjectBytes, getObjectInfo, putObject } from "@/lib/r2";
import { getSession } from "@/lib/session";

export const maxDuration = 300;

function isCompressionLevel(value: unknown): value is CompressionLevel {
  return COMPRESSION_LEVELS.includes(value as CompressionLevel);
}

// Runs after the browser has uploaded the input: verifies it, has iLovePDF compress it,
// stores the result in R2 and returns a short-lived download URL.
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ message: "Please sign in to compress PDFs." }, { status: 401 });
  }
  const userId = session.user.id;
  const { id } = await params;
  if (!isUuid(id)) {
    return NextResponse.json({ message: "Not found" }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const level = body?.level ?? "recommended";
  if (!isCompressionLevel(level)) {
    return NextResponse.json({ message: "Invalid compression level" }, { status: 400 });
  }

  // Claiming the run atomically means a double submit cannot compress (and bill) twice.
  const [run] = await db
    .update(toolRuns)
    .set({ status: "processing" })
    .where(and(eq(toolRuns.id, id), eq(toolRuns.userId, userId), eq(toolRuns.tool, "compress"), eq(toolRuns.status, "uploading")))
    .returning();
  if (!run) {
    const [existing] = await db
      .select({ id: toolRuns.id })
      .from(toolRuns)
      .where(and(eq(toolRuns.id, id), eq(toolRuns.userId, userId)));
    return existing
      ? NextResponse.json({ message: "This file has already been processed" }, { status: 409 })
      : NextResponse.json({ message: "Not found" }, { status: 404 });
  }

  const inputKey = buildToolKey(userId, run.id, "input");
  const outputKey = buildToolKey(userId, run.id, "output");
  const fail = async (message: string, status: number) => {
    await db.update(toolRuns).set({ status: "failed" }).where(eq(toolRuns.id, run.id));
    return NextResponse.json({ message }, { status });
  };

  try {
    const info = await getObjectInfo(inputKey);
    if (!info || info.size !== run.fileSize) {
      return await fail("The upload did not complete. Please try again.", 400);
    }
    const header = new TextDecoder().decode(await getObjectBytes(inputKey, { start: 0, end: 4 }));
    if (header !== "%PDF-") {
      return await fail("This file is not a valid PDF.", 400);
    }

    const output = await compressPdfFromUrl({ sourceUrl: await createDownloadUrl(inputKey, run.fileName), fileName: run.fileName, level });
    await putObject(outputKey, output, "application/pdf");
    await db.update(toolRuns).set({ status: "done", outputSize: output.byteLength }).where(eq(toolRuns.id, run.id));

    return NextResponse.json({
      downloadUrl: await createDownloadUrl(outputKey, `compressed-${run.fileName}`),
      originalSize: run.fileSize,
      compressedSize: output.byteLength,
    });
  } catch (error) {
    console.error(`Compress run ${run.id} failed`, error);
    return await fail("Compression failed. Please try again later.", 502);
  } finally {
    await deleteObject(inputKey).catch((error) => console.error(`Failed to delete ${inputKey}`, error));
  }
}
