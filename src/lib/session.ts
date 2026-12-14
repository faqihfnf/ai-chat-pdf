import "server-only";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";

// Reads the Better Auth session from the incoming request (route handlers,
// server components and server actions). Returns null when signed out.
export async function getSession() {
  return auth.api.getSession({ headers: await headers() });
}
