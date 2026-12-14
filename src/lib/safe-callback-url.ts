export const DEFAULT_CALLBACK_URL = "/dashboard";

// Only allow same-site relative paths, so a crafted ?callbackURL= cannot
// send a user to another site after sign-in ("//evil.com" and "/\evil.com"
// are treated as absolute URLs by browsers).
export function getSafeCallbackURL(value: unknown): string {
  if (typeof value !== "string") return DEFAULT_CALLBACK_URL;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return DEFAULT_CALLBACK_URL;
  }
  return value;
}
