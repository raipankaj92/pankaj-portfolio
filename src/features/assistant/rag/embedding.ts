import type { EmbeddingProvider } from "./types";

const tokens = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(/\s+/).filter(Boolean);
const hash = (value: string, dimensions: number) => [...value].reduce((total, character) => (total * 31 + character.charCodeAt(0)) % dimensions, 0);

/** Local deterministic adapter for development and tests; replace behind EmbeddingProvider for hosted embeddings later. */
export class HashEmbeddingProvider implements EmbeddingProvider {
  constructor(private readonly dimensions = 256) {}
  async embed(text: string) {
    const vector = Array.from({ length: this.dimensions }, () => 0);
    for (const token of tokens(text)) vector[hash(token, this.dimensions)] += 1;
    const magnitude = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0));
    return magnitude ? vector.map((value) => value / magnitude) : vector;
  }
}
