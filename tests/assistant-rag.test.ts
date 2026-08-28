import assert from "node:assert/strict";
import test from "node:test";
import { portfolio } from "../src/lib/portfolio";
import { chunkKnowledgeDocuments } from "../src/features/assistant/rag/chunking";
import { HashEmbeddingProvider } from "../src/features/assistant/rag/embedding";
import { buildPortfolioKnowledge } from "../src/features/assistant/rag/knowledge";
import { answerWithRetrievedContext, streamWithRetrievedContext } from "../src/features/assistant/rag/assistant";
import { validateAssistantRequest } from "../src/features/assistant/rag/request";
import { PortfolioRetriever } from "../src/features/assistant/rag/retrieval";
import type { EmbeddedChunk, LLMProvider, SearchResult, VectorStore } from "../src/features/assistant/rag/types";
import { InMemoryVectorStore } from "../src/features/assistant/rag/vector-store";
import { getEngineeringDecisions, getProjectBySlug, getProjectNavigation, getVisibleProjectSections } from "../src/features/projects/project-utils";

test("knowledge documents are generated from canonical portfolio data with project metadata", () => {
  const documents = buildPortfolioKnowledge(portfolio);
  const wheelio = documents.find((document) => document.id === "project:wheelio");
  assert.equal(wheelio?.source.title, "Wheelio AI Vehicle Rental Platform");
  assert.equal(wheelio?.source.projectId, "wheelio");
  assert.match(wheelio?.content ?? "", /AI-powered vehicle rental platform/);
});

test("chunking retains source metadata and semantic architecture content", () => {
  const architecture = buildPortfolioKnowledge(portfolio).find((document) => document.id === "architecture:logistics");
  assert.ok(architecture);
  const [chunk] = chunkKnowledgeDocuments([architecture], 700);
  assert.equal(chunk.source.projectId, "logistics");
  assert.match(chunk.content, /DELIVERY AGENT MODULE/);
  assert.match(chunk.content, /Database \/ model/);
});

test("in-memory vector store satisfies the provider-independent retrieval interface", async () => {
  const store: VectorStore = new InMemoryVectorStore();
  const item: EmbeddedChunk = { chunk: { id: "test:0", documentId: "test", chunkIndex: 0, content: "Wheelio RAG", source: { type: "project", id: "wheelio", title: "Wheelio" } }, vector: [1, 0] };
  await store.upsert([item]);
  const [result] = await store.search([1, 0], { limit: 1 });
  assert.equal(result.chunk.source.id, "wheelio");
  assert.equal(result.score, 1);
});

test("retrieval returns multiple canonical sources and no results for unrelated input", async () => {
  const retriever = new PortfolioRetriever(new HashEmbeddingProvider(), new InMemoryVectorStore());
  await retriever.index(portfolio);
  const comparisons = await retriever.retrieve("compare wheelio and prepmate");
  assert.ok(comparisons.some((result) => result.source.projectId === "wheelio"));
  assert.ok(comparisons.some((result) => result.source.projectId === "prepmate"));
  assert.deepEqual(await retriever.retrieve("qwerty123"), []);
});

test("assistant API request validation rejects malformed and oversized input", () => {
  assert.deepEqual(validateAssistantRequest({ query: "  wheelio  " }), { query: "wheelio" });
  assert.ok("error" in validateAssistantRequest({}));
  assert.ok("error" in validateAssistantRequest({ query: "" }));
  assert.ok("error" in validateAssistantRequest({ query: "x".repeat(501) }));
});

test("grounded assistant sends only retrieved context to its LLM provider and preserves sources", async () => {
  const results: SearchResult[] = [{ content: "Wheelio is an AI-powered vehicle rental platform.", score: 0.9, source: { type: "project", id: "project:wheelio", projectId: "wheelio", title: "Wheelio AI Vehicle Rental Platform" } }];
  let received: { system: string; prompt: string } | undefined;
  const provider: LLMProvider = { generate: async (input) => { received = input; return { content: "Wheelio is a vehicle rental platform with an AI-powered experience." }; } };
  const result = await answerWithRetrievedContext("explain wheelio simply", { retrieve: async () => results }, async () => "deterministic fallback", provider);
  assert.equal(result.content, "Wheelio is a vehicle rental platform with an AI-powered experience.");
  assert.deepEqual(result.sources, [results[0].source]);
  assert.match(received?.prompt ?? "", /Wheelio is an AI-powered vehicle rental platform/);
  assert.doesNotMatch(received?.prompt ?? "", /Ezzy Split/);
  assert.match(received?.system ?? "", /Answer only from the supplied retrieved portfolio context/);
});

test("no retrieval short-circuits the provider and returns the grounded no-information fallback", async () => {
  let providerCalls = 0;
  let fallbackCalls = 0;
  const provider: LLMProvider = { generate: async () => { providerCalls += 1; return { content: "should not run" }; } };
  const result = await answerWithRetrievedContext("qwerty123", { retrieve: async () => [] }, async () => { fallbackCalls += 1; return "should not run"; }, provider);
  assert.equal(result.content, "I don't have enough information in my portfolio data to answer that.");
  assert.deepEqual(result.sources, []);
  assert.equal(providerCalls, 0);
  assert.equal(fallbackCalls, 0);
});

test("provider failure and missing provider use the deterministic fallback", async () => {
  const results: SearchResult[] = [{ content: "Pankaj studied at NIT Silchar.", score: 0.8, source: { type: "education", id: "nit", title: "National Institute of Technology, Silchar" } }];
  const failingProvider: LLMProvider = { generate: async () => { throw new Error("provider failure"); } };
  const failed = await answerWithRetrievedContext("where did pankaj study?", { retrieve: async () => results }, async () => "deterministic education response", failingProvider);
  const missing = await answerWithRetrievedContext("where did pankaj study?", { retrieve: async () => results }, async () => "deterministic education response");
  assert.equal(failed.content, "deterministic education response");
  assert.equal(missing.content, "deterministic education response");
  assert.deepEqual(missing.sources, results.map((result) => result.source));
});

const streamEvents = async (stream: AsyncIterable<unknown>) => {
  const events: unknown[] = [];
  for await (const event of stream) events.push(event);
  return events;
};

test("streaming provider emits multiple chunks and final canonical sources", async () => {
  const results: SearchResult[] = [{ content: "Wheelio is an AI-powered vehicle rental platform.", score: 0.9, source: { type: "project", id: "project:wheelio", projectId: "wheelio", title: "Wheelio AI Vehicle Rental Platform" } }];
  let receivedPrompt = "";
  const provider: LLMProvider = {
    generate: async () => ({ content: "unused" }),
    generateStream: async function* (input) { receivedPrompt = input.prompt; yield { content: "Wheelio is an AI-powered" }; yield { content: " vehicle rental platform." }; },
  };
  const events = await streamEvents(streamWithRetrievedContext("explain wheelio", { retrieve: async () => results }, async () => "fallback", provider)) as Array<{ type: string; content?: string; sources?: SearchResult["source"][] }>;
  assert.equal(events.filter((event) => event.type === "content").map((event) => event.content).join(""), "Wheelio is an AI-powered vehicle rental platform.");
  assert.deepEqual(events.at(-1), { type: "complete", sources: results.map((result) => result.source) });
  assert.match(receivedPrompt, /Wheelio is an AI-powered vehicle rental platform/);
});

test("streaming no-retrieval query does not call Gemini", async () => {
  let calls = 0;
  const provider: LLMProvider = { generate: async () => ({ content: "unused" }), generateStream: async function* () { calls += 1; yield { content: "unused" }; } };
  const events = await streamEvents(streamWithRetrievedContext("asdfgh", { retrieve: async () => [] }, async () => "fallback", provider));
  assert.equal(calls, 0);
  assert.deepEqual(events, [{ type: "content", content: "I don't have enough information in my portfolio data to answer that." }, { type: "complete", sources: [] }]);
});

test("streaming missing provider and pre-content failure use the deterministic fallback", async () => {
  const results: SearchResult[] = [{ content: "Pankaj studied at NIT Silchar.", score: 0.8, source: { type: "education", id: "nit", title: "National Institute of Technology, Silchar" } }];
  const failedProvider: LLMProvider = { generate: async () => ({ content: "unused" }), generateStream: async function* () { throw new Error("provider failure"); } };
  const missing = await streamEvents(streamWithRetrievedContext("where did pankaj study?", { retrieve: async () => results }, async () => "deterministic response"));
  const failed = await streamEvents(streamWithRetrievedContext("where did pankaj study?", { retrieve: async () => results }, async () => "deterministic response", failedProvider));
  assert.equal((missing[0] as { content: string }).content, "deterministic response");
  assert.equal((failed[0] as { content: string }).content, "deterministic response");
});

test("streaming provider failure after content preserves partial response without duplication", async () => {
  const results: SearchResult[] = [{ content: "Wheelio is an AI-powered vehicle rental platform.", score: 0.9, source: { type: "project", id: "project:wheelio", title: "Wheelio AI Vehicle Rental Platform" } }];
  const provider: LLMProvider = { generate: async () => ({ content: "unused" }), generateStream: async function* () { yield { content: "Wheelio is" }; throw new Error("connection interrupted"); } };
  const events = await streamEvents(streamWithRetrievedContext("explain wheelio", { retrieve: async () => results }, async () => "must not be used", provider));
  assert.deepEqual(events, [{ type: "content", content: "Wheelio is" }, { type: "interrupted" }, { type: "complete", sources: results.map((result) => result.source) }]);
});

test("project explorer selects the canonical projects and preserves adjacent navigation", () => {
  const wheelio = getProjectBySlug("wheelio");
  const prepmate = getProjectBySlug("prepmate");
  assert.equal(wheelio?.name, "Wheelio AI Vehicle Rental Platform");
  assert.equal(prepmate?.overview, "An AI-powered mock interview platform for interactive interview practice and personalized evaluation.");
  assert.equal(getProjectBySlug("missing-project"), undefined);
  assert.equal(getProjectNavigation(prepmate!).previous?.slug, "wheelio");
  assert.equal(getProjectNavigation(prepmate!).next?.slug, "logistics");
});

test("project explorer exposes only canonical optional sections, architecture, contribution, and links", () => {
  const wheelio = getProjectBySlug("wheelio")!;
  const logistics = getProjectBySlug("logistics")!;
  const prepmate = getProjectBySlug("prepmate")!;
  assert.equal(getVisibleProjectSections(wheelio).architecture, true);
  assert.deepEqual(getEngineeringDecisions(wheelio), ["Keep AI responses grounded with retrieved application-specific knowledge.", "Connect the AI experience to application functionality through tool calling."]);
  assert.equal(getVisibleProjectSections(logistics).contribution, true);
  assert.equal(logistics.contribution, "Delivery Agent Module within a team project.");
  assert.equal(getVisibleProjectSections(wheelio).links, true);
  assert.equal(getVisibleProjectSections(prepmate).links, false);
});
