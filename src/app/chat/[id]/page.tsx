import type { Metadata } from "next";
import DocumentWorkspace from "@/components/chat/DocumentWorkspace";

export const metadata: Metadata = { title: "Chat PDF | Pedeef" };

export default async function ChatDocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // Keyed so opening another document starts with fresh viewer and chat state.
  return <DocumentWorkspace key={id} chatId={id} />;
}
