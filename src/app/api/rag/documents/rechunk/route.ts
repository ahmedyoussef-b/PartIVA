import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth-admin';
import { rechunkRagDocument } from '@/lib/rag/store';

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

  const result = await rechunkRagDocument(id);
  if (!result.ok) return NextResponse.json({ error: 'Document introuvable' }, { status: 404 });
  console.info('[RAG][RECHUNK]', result);
  return NextResponse.json(result);
}
