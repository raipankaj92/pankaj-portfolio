import "server-only";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import type { LLMProvider } from "./types";

const defaultModel = "gemini-3.5-flash";

function logGeminiConfiguration(apiKeyConfigured: boolean, model: string) {
  if (process.env.NODE_ENV !== "test") console.info("[assistant] Gemini configuration", { apiKeyConfigured, model });
}

export class GeminiLLMProvider implements LLMProvider {
  private readonly client: GoogleGenAI;

  constructor(apiKey: string, private readonly model = defaultModel) { this.client = new GoogleGenAI({ apiKey }); }

  async generate(input: { system: string; prompt: string }) {
    const request = this.client.models.generateContent({ model: this.model, contents: input.prompt, config: { systemInstruction: input.system, temperature: 0.2, maxOutputTokens: 500, thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL } } });
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => { timeoutId = setTimeout(() => reject(new Error("Gemini request timed out.")), 10_000); });
    let response: Awaited<typeof request>;
    try { response = await Promise.race([request, timeout]); }
    finally { if (timeoutId) clearTimeout(timeoutId); }
    const content = response.text?.trim();
    if (!content) throw new Error("Gemini returned no usable text.");
    return { content };
  }

  async *generateStream(input: { system: string; prompt: string; signal?: AbortSignal }) {
    const request = this.client.models.generateContentStream({ model: this.model, contents: input.prompt, config: { systemInstruction: input.system, temperature: 0.2, maxOutputTokens: 500, thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL }, abortSignal: input.signal } });
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => { timeoutId = setTimeout(() => reject(new Error("Gemini streaming request timed out.")), 10_000); });
    let response: Awaited<typeof request>;
    try { response = await Promise.race([request, timeout]); }
    finally { if (timeoutId) clearTimeout(timeoutId); }
    for await (const chunk of response) {
      const content = chunk.text;
      if (content) yield { content };
    }
  }
}

export function createGeminiProviderFromEnv(environment: NodeJS.ProcessEnv = process.env): LLMProvider | undefined {
  const apiKey = environment.GEMINI_API_KEY?.trim();
  const model = environment.GEMINI_MODEL?.trim() || defaultModel;
  logGeminiConfiguration(Boolean(apiKey), model);
  return apiKey ? new GeminiLLMProvider(apiKey, model) : undefined;
}
