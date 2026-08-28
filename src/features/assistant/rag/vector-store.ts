import type { EmbeddedChunk, VectorStore } from "./types";

const cosineSimilarity = (first: number[], second: number[]) => first.reduce((sum, value, index) => sum + value * (second[index] ?? 0), 0);

export class InMemoryVectorStore implements VectorStore {
  private items = new Map<string, EmbeddedChunk>();
  async upsert(items: EmbeddedChunk[]) { items.forEach((item) => this.items.set(item.chunk.id, item)); }
  async search(queryVector: number[], options: { limit: number }) { return [...this.items.values()].map((item) => ({ chunk: item.chunk, score: cosineSimilarity(queryVector, item.vector) })).sort((first, second) => second.score - first.score).slice(0, options.limit); }
}
