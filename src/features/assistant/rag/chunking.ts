import type { KnowledgeChunk, KnowledgeDocument } from "./types";

export function chunkKnowledgeDocuments(documents: KnowledgeDocument[], maxCharacters = 700): KnowledgeChunk[] {
  return documents.flatMap((document) => {
    const sections = document.content.split(/\n\s*\n/).filter(Boolean);
    const chunks: string[] = [];
    let current = "";
    for (const section of sections) {
      if (current && current.length + section.length + 2 > maxCharacters) { chunks.push(current); current = section; }
      else current += (current ? "\n\n" : "") + section;
    }
    if (current) chunks.push(current);
    return chunks.map((content, chunkIndex) => ({ ...document, id: `${document.id}:chunk:${chunkIndex}`, documentId: document.id, chunkIndex, content }));
  });
}
