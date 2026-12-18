/**
 * Base vectorielle LOCALE — fichier JSON branché sur le projet.
 * Fonctionne hors ligne, sans extension ni service externe.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { VectorEntry, VectorMatch, VectorStore } from './types';

const STORE_PATH =
  process.env.PARTIVA_VECTOR_STORE ||
  path.join(process.cwd(), 'src', 'data', 'vector-store', 'rag-index.json');

interface IndexFile {
  chunks: VectorEntry[];
  createdAt: string;
}

function read(): IndexFile {
  if (!fs.existsSync(STORE_PATH)) return { chunks: [], createdAt: new Date().toISOString() };
  try {
    return JSON.parse(fs.readFileSync(STORE_PATH, 'utf8')) as IndexFile;
  } catch {
    return { chunks: [], createdAt: new Date().toISOString() };
  }
}

function write(index: IndexFile): void {
  fs.mkdirSync(path.dirname(STORE_PATH), { recursive: true });
  fs.writeFileSync(STORE_PATH, JSON.stringify(index, null, 2), 'utf8');
}

function cosine(a: number[], b: number[]): number {
  const n = Math.min(a.length, b.length);
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < n; i += 1) {
    dot += a[i]! * b[i]!;
    na += a[i]! * a[i]!;
    nb += b[i]! * b[i]!;
  }
  if (!na || !nb) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

export const localVectorStore: VectorStore = {
  kind: 'local',

  async upsert(entries) {
    const index = read();
    const byId = new Map(index.chunks.map((c) => [c.id, c]));
    for (const entry of entries) byId.set(entry.id, entry);
    index.chunks = [...byId.values()];
    index.createdAt = new Date().toISOString();
    write(index);
  },

  async search(embedding, topK = 5) {
    const matches: VectorMatch[] = read().chunks.map((c) => ({
      id: c.id,
      content: c.content,
      score: cosine(embedding, c.embedding),
      metadata: c.metadata ?? {},
    }));
    return matches.sort((a, b) => b.score - a.score).slice(0, topK);
  },

  async count() {
    return read().chunks.length;
  },
};
