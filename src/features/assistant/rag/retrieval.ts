import type { PortfolioData } from "../types";
import { chunkKnowledgeDocuments } from "./chunking";
import { HashEmbeddingProvider } from "./embedding";
import { buildPortfolioKnowledge } from "./knowledge";
import type { EmbeddingProvider, SearchResult, VectorStore } from "./types";
import { InMemoryVectorStore } from "./vector-store";

const ignoredQueryWords = new Set(["and", "the", "for", "with", "from", "what", "when", "where", "which", "how", "does", "did", "are", "you", "can", "tell", "about", "please"]);
const queryWords = (value: string) => new Set(value.toLowerCase().replace(/[^a-z0-9]+/g, " ").split(/\s+/).filter((word) => word.length >= 3 && !ignoredQueryWords.has(word)).flatMap((word) => word.endsWith("s") ? [word, word.slice(0, -1)] : [word]));
const hasLexicalOverlap = (query: string, content: string) => [...queryWords(query)].some((word) => queryWords(content).has(word));
const lexicalConfidence = (query: string, content: string) => {
  const terms = queryWords(query);
  if (!terms.size) return 0;
  const contentTerms = queryWords(content);
  return [...terms].filter((term) => contentTerms.has(term)).length / terms.size;
};

export class PortfolioRetriever {
  constructor(private readonly embeddingProvider: EmbeddingProvider, private readonly vectorStore: VectorStore, private readonly minimumScore = 0.12) {}
  async index(data: PortfolioData) { const chunks = chunkKnowledgeDocuments(buildPortfolioKnowledge(data)); await this.vectorStore.upsert(await Promise.all(chunks.map(async (chunk) => ({ chunk, vector: await this.embeddingProvider.embed(chunk.content) })))); }
  async retrieve(query: string, limit = 6): Promise<SearchResult[]> {
    const queryVector = await this.embeddingProvider.embed(query);
    const matches = await this.vectorStore.search(queryVector, { limit: Number.MAX_SAFE_INTEGER });
    const ranked = matches.filter((match) => hasLexicalOverlap(query, match.chunk.content) && (match.score >= this.minimumScore || lexicalConfidence(query, match.chunk.content) >= 0.3)).sort((first, second) => lexicalConfidence(query, second.chunk.content) - lexicalConfidence(query, first.chunk.content) || second.score - first.score);
    const seenSources = new Set<string>();
    return ranked.filter((match) => { const key = `${match.chunk.source.type}:${match.chunk.source.id}`; if (seenSources.has(key)) return false; seenSources.add(key); return true; }).slice(0, limit).map((match) => ({ content: match.chunk.content, score: match.score, source: match.chunk.source }));
  }
}

export function createLocalPortfolioRetriever() { return new PortfolioRetriever(new HashEmbeddingProvider(), new InMemoryVectorStore()); }
