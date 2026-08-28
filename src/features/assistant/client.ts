import { createPortfolioTools } from "./tools";
import { deterministicAssistantEngine } from "./service";
import type { PortfolioData } from "./types";

interface AssistantApiResponse { content?: unknown; sources?: unknown; }
type AssistantSource = { title: string };

export class AssistantStreamInterruptedError extends Error {
  constructor(public readonly contentReceived: boolean) { super("The assistant stream was interrupted."); }
}

function formatAssistantContent(content: string, sources: unknown) {
  if (content.startsWith("AI ASSISTANT")) return content;
  const sourceTitles = Array.isArray(sources) ? sources.flatMap((source) => typeof source === "object" && source !== null && "title" in source && typeof source.title === "string" ? [source.title] : []) : [];
  return ["AI ASSISTANT", "─".repeat(28), "", content, ...(sourceTitles.length ? ["", "SOURCES", ...[...new Set(sourceTitles)].map((title) => "→ " + title)] : [])].join("\n");
}

export function formatAssistantStreamContent(content: string, sources: AssistantSource[] = []) {
  if (content.startsWith("AI ASSISTANT")) return content;
  const sourceTitles = [...new Set(sources.map((source) => source.title))];
  return ["AI ASSISTANT", "─".repeat(28), "", content || "Generating...", ...(sourceTitles.length ? ["", "SOURCES", ...sourceTitles.map((title) => "→ " + title)] : [])].join("\n");
}

export async function streamPortfolioAssistant(question: string, options: { onChunk: (content: string) => void; onComplete: (sources: AssistantSource[]) => void; signal?: AbortSignal }) {
  const response = await fetch("/api/assistant", { method: "POST", headers: { "Content-Type": "application/json", Accept: "text/event-stream" }, body: JSON.stringify({ query: question }), signal: options.signal });
  if (!response.ok || !response.body || !response.headers.get("content-type")?.includes("text/event-stream")) throw new AssistantStreamInterruptedError(false);
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let contentReceived = false;
  let completed = false;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const events = buffer.split(/\r?\n\r?\n/);
      buffer = events.pop() ?? "";
      for (const rawEvent of events) {
        const data = rawEvent.split(/\r?\n/).find((line) => line.startsWith("data: "))?.slice(6);
        if (!data) continue;
        let event: unknown;
        try { event = JSON.parse(data); } catch { throw new AssistantStreamInterruptedError(contentReceived); }
        if (!event || typeof event !== "object" || !("type" in event)) throw new AssistantStreamInterruptedError(contentReceived);
        if (event.type === "content" && "content" in event && typeof event.content === "string") { contentReceived = true; options.onChunk(event.content); }
        else if (event.type === "complete" && "sources" in event && Array.isArray(event.sources)) {
          completed = true;
          options.onComplete(event.sources.flatMap((source) => typeof source === "object" && source !== null && "title" in source && typeof source.title === "string" ? [{ title: source.title }] : []));
        } else if (event.type === "interrupted" || event.type === "error") throw new AssistantStreamInterruptedError(contentReceived);
      }
    }
  } finally {
    if (!completed) await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
  if (!completed) throw new AssistantStreamInterruptedError(contentReceived);
}

export async function requestPortfolioAssistant(question: string, data: PortfolioData) {
  try {
    const response = await fetch("/api/assistant", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ query: question }) });
    if (response.ok) {
      const payload = await response.json() as AssistantApiResponse;
      if (typeof payload.content === "string") return formatAssistantContent(payload.content, payload.sources);
    }
  } catch { /* Use the deterministic assistant when the server boundary is unavailable. */ }
  return (await deterministicAssistantEngine.answer(question, createPortfolioTools(data))).content;
}
