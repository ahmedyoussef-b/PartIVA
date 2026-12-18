import { NextResponse } from 'next/server';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { requireAdmin } from '@/lib/auth-admin';
import { findRagDocumentById, searchRag } from '@/lib/rag/store';
import { makeSmokeQueries } from '@/lib/rag/quality';
import type { RagCollection } from '@/lib/rag/types';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }

  const body = (await req.json().catch(() => ({}))) as { id?: string; collection?: RagCollection; queries?: string[]; limit?: number };
  const id = typeof body.id === 'string' ? body.id.trim() : '';
  if (!id) return NextResponse.json({ error: 'id requis' }, { status: 400 });

  const found = await findRagDocumentById(id);
  if (!found) return NextResponse.json({ error: 'Document introuvable' }, { status: 404 });
  const meta = found.meta;

  const queries = (Array.isArray(body.queries) && body.queries.length > 0)
    ? body.queries.map(String).map((s) => s.trim()).filter(Boolean).slice(0, 8).map((q) => ({ query: q, discriminant: true }))
    : makeSmokeQueries({ title: meta.title, component: meta.component, function: meta.function, tags: meta.tags });

  const results = [] as Array<{ query: string; ok: boolean; top_score?: number; top_title?: string; top_chunk_id?: string }>;
  for (const q of queries) {
    const qQuery = q.query;
    const hits = await searchRag(meta.collection, qQuery, 3);
    const top = hits[0];
    const ok = !!top && top.document.id === meta.id;
    results.push({ query: qQuery, ok, top_score: top?.score, top_title: top?.document.title, top_chunk_id: top?.chunk.id });
  }

  const passed = results.filter((r) => r.ok).length;
  const total = results.length;
  const smoke = { passed, total, ok: total > 0 && passed >= Math.max(1, Math.ceil(total / 2)), results };

  // persist on meta
  const abs = found.metaPath;
  const root = process.cwd();
  const rel = path.relative(root, abs).replace(/\\/g, '/');
  if (rel.startsWith('rag_data/')) {
    try {
      const raw = JSON.parse(await fs.readFile(abs, 'utf8'));
      raw.smoke_tests = results;
      raw.smoke_tested_at = new Date().toISOString();
      raw.pipeline = { ...(raw.pipeline || {}), smoke_tested: smoke.ok };
      await fs.writeFile(abs, JSON.stringify(raw, null, 2), 'utf8');
    } catch { /* ignore */ }
  }

  console.info('[RAG][SMOKE]', { id, collection: meta.collection, passed, total });
  return NextResponse.json({ document_id: id, collection: meta.collection, ...smoke });
}
