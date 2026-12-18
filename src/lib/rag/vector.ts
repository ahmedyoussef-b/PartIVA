import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { RagChunk, RagCollection } from './types';

const ROOT = process.cwd();
const VECTOR_DIR = path.join(ROOT, 'vector');
const DIM = 256;

function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^a-z0-9_\-\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokens(s: string): string[] {
  return normalizeText(s).split(' ').filter((t) => t.length >= 2);
}

function hashToken(t: string): number {
  let h = 2166136261;
  for (let i = 0; i < t.length; i++) {
    h ^= t.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) % DIM;
}

export function embedText(text: string): number[] {
  const v = new Array<number>(DIM).fill(0);
  const toks = tokens(text);
  for (const t of toks) {
    const idx = hashToken(t);
    v[idx] = (v[idx] ?? 0) + 1;
  }
  // small char-ngram signal
  const norm = normalizeText(text);
  for (let i = 0; i < norm.length - 2; i++) {
    const g = norm.slice(i, i + 3);
    if (g.trim().length === 3) {
      const idx = hashToken(g);
      v[idx] = (v[idx] ?? 0) + 0.2;
    }
  }
  const normLen = Math.sqrt(v.reduce((s, x) => s + x * x, 0)) || 1;
  return v.map((x) => Number((x / normLen).toFixed(6)));
}

export function cosine(a: number[], b: number[]): number {
  let dot = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) dot += (a[i] || 0) * (b[i] || 0);
  return dot;
}

type VectorEntry = { chunk_id: string; document_id: string; collection: RagCollection; vector: number[] };

export async function readVectorIndex(collection: RagCollection): Promise<Map<string, number[]>> {
  const file = path.join(VECTOR_DIR, `${collection}.index.json`);
  try {
    const raw = JSON.parse(await fs.readFile(file, 'utf8')) as { entries?: VectorEntry[] };
    const map = new Map<string, number[]>();
    for (const e of raw.entries || []) {
      if (e?.chunk_id && Array.isArray(e.vector)) map.set(String(e.chunk_id), e.vector as number[]);
    }
    return map;
  } catch {
    return new Map();
  }
}

export async function writeVectorIndex(collection: RagCollection, chunks: RagChunk[]): Promise<{ count: number; file: string }> {
  await fs.mkdir(VECTOR_DIR, { recursive: true });
  const entries: VectorEntry[] = chunks.map((c) => ({
    chunk_id: c.id,
    document_id: c.document_id,
    collection,
    vector: embedText([c.section, c.content, ...(c.tags || [])].join(' ')),
  }));
  const file = path.join(VECTOR_DIR, `${collection}.index.json`);
  const payload = {
    collection,
    dim: DIM,
    model: 'local-hash-bow-v1',
    updated_at: new Date().toISOString(),
    count: entries.length,
    entries,
  };
  await fs.writeFile(file, JSON.stringify(payload), 'utf8');
  return { count: entries.length, file: path.posix.join('vector', `${collection}.index.json`) };
}
