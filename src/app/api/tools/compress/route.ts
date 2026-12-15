import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { FILE_UPLOAD_LIMITS } from "@/constant/file-upload-limit";
import { db } from "@/db";
import { toolRuns } from "@/db/schema";
import { isCompressAvailable } from "@/lib/ilovepdf";
import { buildToolKey, createUploadUrl } from "@/lib/r2";
import { getSession } from "@/lib/session";
import { MAX_COMPRESS_PER_DAY } from "@/lib/upload-limits";
import { toolRunsInLastDay } from "@/lib/usage-limits";

const PDF_CONTENT_TYPE = "application/pdf";
const MAX_FILE_NAME_LENGTH = 255;
const MAX_SIZE_BYTES = FILE_UPLOAD_LIMITS.COMPRESS_PDF.maxFileSize;

// Starts a compress run: checks the daily limit, records the run and returns a presigned
// URL the browser uses to PUT the PDF straight into R2.
export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ message: "Please sign in to compress PDFs." }, { status: 401 });
    }
    if (!isCompressAvailable()) {
      return NextResponse.json({ message: "Compression is not available right now." }, { status: 503 });
    }
    const userId = session.user.id;

    const body = await request.json().catch(() => null);
    const fileName = typeof body?.fileName === "string" ? body.fileName.trim() : "";
    const fileSize = body?.fileSize;

    if (!fileName || fileName.length > MAX_FILE_NAME_LENGTH) {
      return NextResponse.json({ message: "A valid file name is required" }, { status: 400 });
    }
    if (body?.contentType !== PDF_CONTENT_TYPE) {
      return NextResponse.json({ message: "Only PDF files are supported" }, { status: 415 });
    }
    if (!Number.isInteger(fileSize) || fileSize <= 0) {
      return NextResponse.json({ message: "A valid file size is required" }, { status: 400 });
    }
    if (fileSize > MAX_SIZE_BYTES) {
      return NextResponse.json({ message: `File is larger than ${MAX_SIZE_BYTES / 1024 / 1024} MB` }, { status: 413 });
    }

    if ((await toolRunsInLastDay(userId, "compress")) >= MAX_COMPRESS_PER_DAY) {
      return NextResponse.json({ message: `You can compress up to ${MAX_COMPRESS_PER_DAY} PDFs per day. Please try again later.` }, { status: 429 });
    }

    const [run] = await db.insert(toolRuns).values({ userId, tool: "compress", fileName, fileSize }).returning({ id: toolRuns.id });
    let uploadUrl: string;
    try {
      uploadUrl = await createUploadUrl({ key: buildToolKey(userId, run.id, "input"), contentType: PDF_CONTENT_TYPE, contentLength: fileSize });
    } catch (error) {
      // Without a URL the run can never finish, so it must not use up the daily limit.
      await db.delete(toolRuns).where(eq(toolRuns.id, run.id));
      throw error;
    }

    return NextResponse.json({ runId: run.id, uploadUrl, contentType: PDF_CONTENT_TYPE }, { status: 201 });
  } catch (error) {
    console.error("Failed to start compress run", error);
    return NextResponse.json({ message: "Could not start compression. Please try again." }, { status: 500 });
  }
}
