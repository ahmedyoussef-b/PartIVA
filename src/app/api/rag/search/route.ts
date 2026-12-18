import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth-admin';
import { buildRagContext, searchRag } from '@/lib/rag/store';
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
  const collection = (body.collection === 'rag_spec' ? 'rag_spec' : body.collection === 'rag_cdc' ? 'rag_cdc' : null) as RagCollection | null;
  const query = typeof body.query === 'string' ? body.query.trim() : '';
  const limit = typeof body.limit === 'number' && Number.isFinite(body.limit) ? Math.max(1, Math.min(10, Math.floor(body.limit))) : 5;
  if (!collection) return NextResponse.json({ error: 'collection requise (rag_cdc|rag_spec)' }, { status: 400 });
  if (!query) return NextResponse.json({ error: 'query requise' }, { status: 400 });

  const hits = await searchRag(collection, query, limit);
  return NextResponse.json({
    ok: true,
    collection,
    query,
    count: hits.length,
    hits: hits.map((h) => ({
      score: Number(h.score.toFixed(3)),
      reason: h.reason,
      document: { id: h.document.id, title: h.document.title, type: h.document.document_type, status: h.document.status, source: h.document.source, source_url: h.document.source_url },
      chunk: { id: h.chunk.id, section: h.chunk.section, source_path: h.chunk.source_path, content: h.chunk.content.slice(0, 500) },
    })),
    contextText: buildRagContext(hits),
  });
}
