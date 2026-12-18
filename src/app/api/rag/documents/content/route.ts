import { NextResponse } from 'next/server';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { requireAdmin } from '@/lib/auth-admin';
import { findRagDocumentById } from '@/lib/rag/store';

export const runtime = 'nodejs';

export async function GET(req: Request) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }

  const { searchParams } = new URL(req.url);
  const id = (searchParams.get('id') || '').trim();
  if (!id) return NextResponse.json({ error: 'id requis' }, { status: 400 });

  const found = await findRagDocumentById(id);
  if (!found) return NextResponse.json({ error: 'Document introuvable' }, { status: 404 });

  const root = process.cwd();
  const abs = path.isAbsolute(found.meta.normalized_path) ? found.meta.normalized_path : path.join(root, found.meta.normalized_path);
  const rel = path.relative(root, abs).replace(/\\/g, '/');
  if (!rel.startsWith('rag_data/')) return NextResponse.json({ error: 'Chemin invalide' }, { status: 400 });

  try {
    const content = await fs.readFile(abs, 'utf8');
    return NextResponse.json({ ok: true, meta: found.meta, content, path: rel });
  } catch {
    return NextResponse.json({ error: 'Fichier normalisé introuvable' }, { status: 404 });
  }
}
