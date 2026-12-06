import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth-admin';
import { listRagDocuments } from '@/lib/rag/store';
import type { RagCollection } from '@/lib/rag/types';

export const runtime = 'nodejs';

export async function GET(req: Request) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }
  const { searchParams } = new URL(req.url);
  const collectionParam = searchParams.get('collection');
  const collection = (collectionParam === 'rag_cdc' || collectionParam === 'rag_spec') ? (collectionParam as RagCollection) : undefined;
  const docs = await listRagDocuments(collection);
  return NextResponse.json({ ok: true, count: docs.length, documents: docs });
}
