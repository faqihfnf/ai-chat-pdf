import "server-only";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { env } from "@/env";


let provider: ReturnType<typeof createOpenAICompatible> | undefined;

// Sumopod speaks the OpenAI API. Created on first use, so modules that only import types stay cheap.
function getProvider() {
  provider ??= createOpenAICompatible({
    name: "sumopod",
    apiKey: env.SUMOPOD_API_KEY,
    baseURL: env.SUMOPOD_BASE_URL,
  });
  return provider;
}

function chatModelId() {
  return env.AI_CHAT_MODEL;
}

export function chatModel() {
  return getProvider().chatModel(chatModelId());
}

export function embeddingModel() {
  return getProvider().embeddingModel(env.AI_EMBEDDING_MODEL);
}

// seed models think before answering by default, which delays the first visible token by
// ~12s on Sumopod. "minimal" brings it under a second. Other models may not accept that
// value, so they only get a reasoning effort when AI_REASONING_EFFORT sets one.
export function chatProviderOptions(): Record<string, Record<string, string>> | undefined {
  const reasoningEffort = env.AI_REASONING_EFFORT ?? (chatModelId().startsWith("seed-") ? "minimal" : undefined);
  return reasoningEffort ? { sumopod: { reasoningEffort } } : undefined;
}
