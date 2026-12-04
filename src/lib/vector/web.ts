/**
 * Base vectorielle WEB — pgvector dans Neon (PostgreSQL).
 * La table est créée à la demande ; le client web est réutilisé (aucun
 * conflit avec le client local).
 */
import { getWebPrisma } from '@/lib/prisma-web';
import type { VectorEntry, VectorMatch, VectorStore } from './types';

const DIMENSIONS = 1536;

async function ensureTable() {
  const db = getWebPrisma();
  await db.$executeRawUnsafe('CREATE EXTENSION IF NOT EXISTS vector');
  await db.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS rag_chunks (
      id TEXT PRIMARY KEY,
      content TEXT NOT NULL,
      embedding vector(${DIMENSIONS}) NOT NULL,
      metadata JSONB NOT NULL DEFAULT '{}'::jsonb
    )
  `);
}

function literal(embedding: number[]): string {
  return `[${embedding.join(',')}]`;
}

export const webVectorStore: VectorStore = {
  kind: 'web',

  async upsert(entries) {
    await ensureTable();
    const db = getWebPrisma();
    for (const entry of entries) {
      await db.$executeRawUnsafe(
        `INSERT INTO rag_chunks (id, content, embedding, metadata)
         VALUES ($1, $2, $3::vector, $4::jsonb)
         ON CONFLICT (id) DO UPDATE SET
           content = EXCLUDED.content,
           embedding = EXCLUDED.embedding,
           metadata = EXCLUDED.metadata`,
        entry.id,
        entry.content,
        literal(entry.embedding),
        JSON.stringify(entry.metadata ?? {}),
      );
    }
  },

  async search(embedding, topK = 5) {
    await ensureTable();
    const db = getWebPrisma();
    const rows = await db.$queryRawUnsafe<VectorMatch[]>(
      `SELECT id, content, metadata,
              1 - (embedding <=> $1::vector) AS score
       FROM rag_chunks
       ORDER BY embedding <=> $1::vector
       LIMIT $2`,
      literal(embedding),
      topK,
    );
    return rows;
  },

  async count() {
    await ensureTable();
    const db = getWebPrisma();
    const rows = await db.$queryRawUnsafe<Array<{ count: bigint }>>(
      'SELECT COUNT(*)::bigint AS count FROM rag_chunks',
    );
    return Number(rows[0]?.count ?? 0);
  },
};
