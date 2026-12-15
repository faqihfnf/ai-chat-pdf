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

function chatModelId() {
  return process.env.AI_CHAT_MODEL || DEFAULT_CHAT_MODEL;
}

export function chatModel() {
  return getProvider().chatModel(chatModelId());
}

export function embeddingModel() {
  return getProvider().embeddingModel(process.env.AI_EMBEDDING_MODEL || DEFAULT_EMBEDDING_MODEL);
}

// seed models think before answering by default, which delays the first visible token by
// ~12s on Sumopod. "minimal" brings it under a second. Other models may not accept that
// value, so they only get a reasoning effort when AI_REASONING_EFFORT sets one.
export function chatProviderOptions(): Record<string, Record<string, string>> | undefined {
  const reasoningEffort = process.env.AI_REASONING_EFFORT || (chatModelId().startsWith("seed-") ? "minimal" : undefined);
  return reasoningEffort ? { sumopod: { reasoningEffort } } : undefined;
}
