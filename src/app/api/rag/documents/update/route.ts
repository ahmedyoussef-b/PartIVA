import { NextResponse } from 'next/server';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { requireAdmin } from '@/lib/auth-admin';
import { findRagDocumentById } from '@/lib/rag/store';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const id = typeof body.id === 'string' ? body.id.trim() : '';
  if (!id) return NextResponse.json({ error: 'id requis' }, { status: 400 });

  const found = await findRagDocumentById(id);
  if (!found) return NextResponse.json({ error: 'Document introuvable' }, { status: 404 });

  const next = { ...found.meta };
  if (typeof body.title === 'string' && body.title.trim()) next.title = body.title.trim().slice(0, 160);
  if (typeof body.function === 'string') next.function = body.function.trim() || undefined;
  if (typeof body.component === 'string') next.component = body.component.trim() || undefined;
  if (typeof body.context === 'string') next.context = body.context.trim() || undefined;
  if (typeof body.source === 'string') next.source = body.source.trim() || undefined;
  if (typeof body.version === 'string') next.version = body.version.trim() || undefined;
  if (typeof body.source_url === 'string') next.source_url = body.source_url.trim() || undefined;
  if (Array.isArray(body.tags)) next.tags = body.tags.map(String).map((t) => t.trim()).filter(Boolean).slice(0, 30);
  if (body.status === 'draft' || body.status === 'reviewed' || body.status === 'active' || body.status === 'rejected') next.status = body.status;
  if (body.module === 'cdc' || body.module === 'spec' || body.module === 'design' || body.module === 'fab' || body.module === null) next.module = body.module ?? undefined;
  next.updated_at = new Date().toISOString().slice(0, 10);

  const abs = found.metaPath;
  const root = process.cwd();
  const rel = path.relative(root, abs).replace(/\\/g, '/');
  if (!rel.startsWith('rag_data/')) return NextResponse.json({ error: 'Chemin invalide' }, { status: 400 });

  await fs.writeFile(abs, JSON.stringify(next, null, 2), 'utf8');
  console.info('[RAG][UPDATE_META]', { id, status: next.status, title: next.title });
  return NextResponse.json({ ok: true, meta: next });
}
