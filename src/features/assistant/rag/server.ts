import "server-only";
import { portfolio } from "@/lib/portfolio";
import { createPortfolioTools, deterministicAssistantEngine } from "..";
import { answerWithRetrievedContext, streamWithRetrievedContext } from "./assistant";
import { createGeminiProviderFromEnv } from "./gemini";
import { createLocalPortfolioRetriever } from "./retrieval";
import type { LLMProvider, SearchResult } from "./types";

let retrieverPromise: Promise<ReturnType<typeof createLocalPortfolioRetriever>> | undefined;
async function getRetriever() { if (!retrieverPromise) retrieverPromise = Promise.resolve(createLocalPortfolioRetriever()).then(async (retriever) => { await retriever.index(portfolio); return retriever; }); return retrieverPromise; }
export async function answerAssistantRequest(query: string, provider?: LLMProvider): Promise<{ content: string; sources: SearchResult["source"][] }> {
  const retriever = await getRetriever();
  return answerWithRetrievedContext(query, retriever, async () => (await deterministicAssistantEngine.answer(query, createPortfolioTools(portfolio))).content, provider ?? createGeminiProviderFromEnv());
}
export async function* streamAssistantRequest(query: string, signal?: AbortSignal, provider?: LLMProvider) {
  const retriever = await getRetriever();
  yield* streamWithRetrievedContext(query, retriever, async () => (await deterministicAssistantEngine.answer(query, createPortfolioTools(portfolio))).content, provider ?? createGeminiProviderFromEnv(), signal);
}
