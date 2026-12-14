import "server-only";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { requireEnv } from "@/lib/require-env";

const DEFAULT_BASE_URL = "https://ai.sumopod.com/v1";
const DEFAULT_CHAT_MODEL = "seed-2-0-lite";
// Must produce vectors of EMBEDDING_DIMENSIONS (1536), the size of the pgvector column.
const DEFAULT_EMBEDDING_MODEL = "text-embedding-3-small";

let provider: ReturnType<typeof createOpenAICompatible> | undefined;

// Sumopod speaks the OpenAI API. Created on first use so builds work without the key.
function getProvider() {
  provider ??= createOpenAICompatible({
    name: "sumopod",
    apiKey: requireEnv("SUMOPOD_API_KEY"),
    baseURL: process.env.SUMOPOD_BASE_URL || DEFAULT_BASE_URL,
  });
  return provider;
}

export function chatModel() {
  return getProvider().chatModel(process.env.AI_CHAT_MODEL || DEFAULT_CHAT_MODEL);
}

export function embeddingModel() {
  return getProvider().embeddingModel(process.env.AI_EMBEDDING_MODEL || DEFAULT_EMBEDDING_MODEL);
}

// seed-2-0 models think before answering by default, which delays the first visible token by
// ~12s on Sumopod. "minimal" brings it under a second; raise it via AI_REASONING_EFFORT.
export function chatProviderOptions() {
  return { sumopod: { reasoningEffort: process.env.AI_REASONING_EFFORT || "minimal" } };
}
