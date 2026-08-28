export type KnowledgeSourceType = "profile" | "education" | "experience" | "skills" | "project" | "architecture" | "challenge" | "engineering" | "contact" | "github";

export interface KnowledgeSource {
  type: KnowledgeSourceType;
  id: string;
  title: string;
  projectId?: string;
}

export interface KnowledgeDocument { id: string; content: string; source: KnowledgeSource; }
export interface KnowledgeChunk extends KnowledgeDocument { documentId: string; chunkIndex: number; }
export interface EmbeddedChunk { chunk: KnowledgeChunk; vector: number[]; }
export interface SearchResult { content: string; score: number; source: KnowledgeSource; }
export interface EmbeddingProvider { embed(text: string): Promise<number[]>; }
export interface VectorStore { upsert(items: EmbeddedChunk[]): Promise<void>; search(queryVector: number[], options: { limit: number }): Promise<Array<{ chunk: KnowledgeChunk; score: number }>>; }
export interface LLMProvider {
  generate(input: { system: string; prompt: string }): Promise<{ content: string }>;
  generateStream?: (input: { system: string; prompt: string; signal?: AbortSignal }) => AsyncIterable<{ content: string }>;
}
