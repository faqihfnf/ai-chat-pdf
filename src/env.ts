import { z } from "zod";

// Validated once, when the server starts and when `next build` loads next.config.ts, so a
// missing or malformed variable fails the deploy with a clear list instead of breaking one
// feature at runtime. Only import this from server code: these values must never reach a
// client bundle. SKIP_ENV_VALIDATION=1 skips the check (for tooling that only needs types).

const required = z.string({ required_error: "is required" }).trim().min(1, "is required");
const optional = z
  .string()
  .trim()
  .optional()
  .transform((value) => value || undefined);

const schema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

    DATABASE_URL: required.url("must be a postgres connection URL"),

    BETTER_AUTH_SECRET: required.min(32, "must be at least 32 characters (openssl rand -base64 32)"),
    BETTER_AUTH_URL: required.url("must be the app's origin, e.g. http://localhost:3000"),
    GOOGLE_CLIENT_ID: required,
    GOOGLE_CLIENT_SECRET: required,

    RESEND_API_KEY: optional,
    EMAIL_FROM: optional,

    R2_ACCOUNT_ID: required,
    R2_ACCESS_KEY_ID: required,
    R2_SECRET_ACCESS_KEY: required,
    R2_BUCKET: required,

    SUMOPOD_API_KEY: required,
    SUMOPOD_BASE_URL: required.url().default("https://ai.sumopod.com/v1"),
    AI_CHAT_MODEL: required.default("seed-2-0-lite"),
    // Must produce 1536-dimension vectors, the size of the pgvector column.
    AI_EMBEDDING_MODEL: required.default("text-embedding-3-small"),
    AI_REASONING_EFFORT: optional.pipe(z.enum(["minimal", "low", "medium", "high"]).optional()),

    LLAMA_CLOUD_API_KEY: required,
    LLAMA_PARSE_TIER: z.enum(["fast", "cost_effective", "agentic", "agentic_plus"]).default("cost_effective"),

    // Optional: without it the compress tool reports that it is unavailable.
    ILOVEPDF_PUBLIC_KEY: optional,
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === "production" && !env.RESEND_API_KEY) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["RESEND_API_KEY"], message: "is required in production to send sign-in emails" });
    }
  });

export type Env = z.infer<typeof schema>;

function parseEnv(): Env {
  // Empty strings from `KEY=` lines count as unset, so defaults and "is required" apply.
  const input = Object.fromEntries(Object.entries(process.env).map(([key, value]) => [key, value === "" ? undefined : value]));
  if (process.env.SKIP_ENV_VALIDATION === "1") return input as unknown as Env;

  const result = schema.safeParse(input);
  if (!result.success) {
    const problems = result.error.issues.map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`).join("\n");
    throw new Error(`Invalid environment variables:\n${problems}\nSee .env.example.`);
  }
  return result.data;
}

export const env = parseEnv();
