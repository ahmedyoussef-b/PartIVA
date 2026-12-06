import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth-admin';
import { deleteRagDocument } from '@/lib/rag/store';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }

  const body = (await req.json().catch(() => ({}))) as { id?: string };
  const id = typeof body.id === 'string' ? body.id.trim() : '';
  if (!id) return NextResponse.json({ error: 'id requis' }, { status: 400 });

  const result = await deleteRagDocument(id);
  if (!result.deleted) return NextResponse.json({ error: 'Document introuvable' }, { status: 404 });
  console.info('[RAG][DELETE]', { id, files: result.files });
  return NextResponse.json({ ok: true, ...result });
}
