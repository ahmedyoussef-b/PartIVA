import { NextResponse } from 'next/server';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { requireAdmin } from '@/lib/auth-admin';
import { loadChunksForCollection, listRagDocuments } from '@/lib/rag/store';
import { writeVectorIndex } from '@/lib/rag/vector';
import type { RagCollection } from '@/lib/rag/types';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const collection = body.collection as RagCollection;
  if (collection !== 'rag_cdc' && collection !== 'rag_spec') {
    return NextResponse.json({ error: 'collection requise (rag_cdc|rag_spec)' }, { status: 400 });
  }

  const { chunks } = await loadChunksForCollection(collection);
  const result = await writeVectorIndex(collection, chunks);

  // mark indexed pipeline flag (best effort)
  const docs = await listRagDocuments(collection);
  for (const d of docs) {
    if (!(d.status === 'active' || d.status === 'reviewed')) continue;
    const abs = path.join(process.cwd(), d.normalized_path.replace(/\.md$/i, '.meta.json'));
    try {
      const raw = JSON.parse(await fs.readFile(abs, 'utf8'));
      raw.pipeline = { ...(raw.pipeline || {}), indexed: true };
      await fs.writeFile(abs, JSON.stringify(raw, null, 2), 'utf8');
    } catch { /* ignore */ }
  }

  console.info('[RAG][INDEX] rebuild', { collection, chunks: chunks.length, file: result.file });
  return NextResponse.json({ ok: true, collection, chunks: chunks.length, ...result });
}
