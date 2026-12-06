import { NextResponse } from 'next/server';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { requireAdmin } from '@/lib/auth-admin';
import { listRagDocuments } from '@/lib/rag/store';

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
  const status = body.status;
  if (!id) return NextResponse.json({ error: 'id requis' }, { status: 400 });
  if (status !== 'draft' && status !== 'reviewed' && status !== 'active' && status !== 'rejected') {
    return NextResponse.json({ error: 'status invalide' }, { status: 400 });
  }

  const docs = await listRagDocuments();
  const doc = docs.find((d) => d.id === id);
  if (!doc) return NextResponse.json({ error: 'Document introuvable' }, { status: 404 });

  const root = process.cwd();
  const abs = path.resolve(root, doc.normalized_path.replace(/\.md$/i, '.meta.json'));
  const ragRoot = path.resolve(root, 'rag_data');
  if (!abs.startsWith(ragRoot)) return NextResponse.json({ error: 'Chemin invalide' }, { status: 400 });

  const meta = JSON.parse(await fs.readFile(abs, 'utf8')) as Record<string, unknown>;
  meta.status = status;
  meta.updated_at = new Date().toISOString().slice(0, 10);
  await fs.writeFile(abs, JSON.stringify(meta, null, 2), 'utf8');
  console.info('[RAG][TRIAGE]', { id, status });
  return NextResponse.json({ ok: true, id, status });
}
