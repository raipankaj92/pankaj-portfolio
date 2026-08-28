import { buildGroundedPrompt, portfolioGroundingInstruction } from "./llm";
import type { LLMProvider, SearchResult } from "./types";

export interface RetrievalPort { retrieve: (query: string) => Promise<SearchResult[]>; }
export interface GroundedAssistantResult { content: string; sources: SearchResult["source"][]; }
export type GroundedAssistantStreamEvent = { type: "content"; content: string } | { type: "complete"; sources: SearchResult["source"][] } | { type: "interrupted" };

const noInformation = "I don't have enough information in my portfolio data to answer that.";
const sourceKey = (source: SearchResult["source"]) => `${source.type}:${source.id}`;

function safeErrorMessage(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return message
    .replace(/([?&](?:key|api[_-]?key|token)=)[^&\s]+/gi, "$1[REDACTED]")
    .replace(/(Bearer\s+)[^\s]+/gi, "$1[REDACTED]");
}

function logDiagnostic(event: string, details: Record<string, unknown> = {}) {
  if (process.env.NODE_ENV !== "test") console.info(`[assistant] ${event}`, details);
}

export async function answerWithRetrievedContext(query: string, retriever: RetrievalPort, fallback: () => Promise<string>, provider?: LLMProvider): Promise<GroundedAssistantResult> {
  const results = await retriever.retrieve(query);
  logDiagnostic("retrieval completed", { contextReturned: results.length > 0, resultCount: results.length });
  if (!results.length) {
    logDiagnostic("fallback skipped", { reason: "no retrieved context" });
    return { content: noInformation, sources: [] };
  }
  const sources = [...new Map(results.map((result) => [sourceKey(result.source), result.source])).values()];
  if (provider) {
    logDiagnostic("Gemini request started");
    try {
      const content = (await provider.generate({ system: portfolioGroundingInstruction, prompt: buildGroundedPrompt(query, results) })).content;
      logDiagnostic("Gemini request succeeded");
      return { content, sources };
    } catch (error) {
      console.error("[assistant] Gemini request failed; deterministic fallback will be used", { error: safeErrorMessage(error) });
    }
  } else {
    logDiagnostic("Gemini request skipped", { reason: "GEMINI_API_KEY is not configured" });
  }
  logDiagnostic("deterministic fallback triggered");
  return { content: await fallback(), sources };
}

export async function* streamWithRetrievedContext(query: string, retriever: RetrievalPort, fallback: () => Promise<string>, provider?: LLMProvider, signal?: AbortSignal): AsyncGenerator<GroundedAssistantStreamEvent> {
  const results = await retriever.retrieve(query);
  logDiagnostic("stream retrieval completed", { contextReturned: results.length > 0, resultCount: results.length });
  if (!results.length) {
    yield { type: "content", content: noInformation };
    yield { type: "complete", sources: [] };
    return;
  }
  const sources = [...new Map(results.map((result) => [sourceKey(result.source), result.source])).values()];
  if (provider?.generateStream) {
    let contentReceived = false;
    try {
      logDiagnostic("Gemini streaming request started");
      for await (const chunk of provider.generateStream({ system: portfolioGroundingInstruction, prompt: buildGroundedPrompt(query, results), signal })) {
        if (!chunk.content) continue;
        contentReceived = true;
        yield { type: "content", content: chunk.content };
      }
      if (!contentReceived) throw new Error("Gemini stream returned no usable text.");
      logDiagnostic("Gemini streaming request succeeded");
      yield { type: "complete", sources };
      return;
    } catch (error) {
      console.error("[assistant] Gemini streaming request failed", { error: safeErrorMessage(error) });
      if (contentReceived) {
        yield { type: "interrupted" };
        yield { type: "complete", sources };
        return;
      }
    }
  } else {
    logDiagnostic("Gemini streaming request skipped", { reason: provider ? "provider does not support streaming" : "GEMINI_API_KEY is not configured" });
  }
  logDiagnostic("deterministic fallback triggered for stream");
  yield { type: "content", content: await fallback() };
  yield { type: "complete", sources };
}
