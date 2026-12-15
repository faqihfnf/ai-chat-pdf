import type { Chat } from "@/db/schema";

// The chat fields the browser may see. Storage keys, owner ids and parse job ids stay on the server.
export type PublicChat = Pick<Chat, "id" | "fileName" | "fileSize" | "status" | "pageCount" | "errorMessage" | "createdAt">;

export function toPublicChat(chat: Chat): PublicChat {
  const { id, fileName, fileSize, status, pageCount, errorMessage, createdAt } = chat;
  return { id, fileName, fileSize, status, pageCount, errorMessage, createdAt };
}
