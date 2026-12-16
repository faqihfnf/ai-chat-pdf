import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { MAX_MESSAGES_PER_DAY, messagesSentInLastDay } from "@/lib/usage-limits";

// Questions the user asked in the last 24 hours, for the quota shown in the chat sidebar.
export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ message: "Masuk dulu untuk melihat kuota." }, { status: 401 });
    }
    const questionsUsed = await messagesSentInLastDay(session.user.id);
    return NextResponse.json({ questionsUsed, questionsMax: MAX_MESSAGES_PER_DAY }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Failed to load usage", error);
    return NextResponse.json({ message: "Kuota gagal dimuat." }, { status: 500 });
  }
}
