import { NextResponse } from 'next/server';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { requireAdmin } from '@/lib/auth-admin';
import { listRagDocuments } from '@/lib/rag/store';

export const runtime = 'nodejs';

async function indexInfo(collection: 'rag_cdc' | 'rag_spec') {
  const file = path.join(process.cwd(), 'vector', `${collection}.index.json`);
  try {
    const stat = await fs.stat(file);
    const raw = JSON.parse(await fs.readFile(file, 'utf8')) as { count?: number; updated_at?: string };
    return { exists: true, count: raw.count ?? 0, updated_at: raw.updated_at ?? stat.mtime.toISOString(), mtime: stat.mtime.toISOString() };
  } catch {
    return { exists: false, count: 0, updated_at: null, mtime: null };
  }
}

export async function GET() {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }

  const [cdc, spec, cdcIdx, specIdx] = await Promise.all([listRagDocuments('rag_cdc'), listRagDocuments('rag_spec'), indexInfo('rag_cdc'), indexInfo('rag_spec')]);
  const countByStatus = (docs: Awaited<ReturnType<typeof listRagDocuments>>) => docs.reduce<Record<string, number>>((acc, d) => { acc[d.status] = (acc[d.status] || 0) + 1; return acc; }, {});
  const latestUsable = (docs: Awaited<ReturnType<typeof listRagDocuments>>) => docs.filter((d) => d.status === 'active' || d.status === 'reviewed').map((d) => d.updated_at).sort().slice(-1)[0] || null;

  return NextResponse.json({
    ok: true,
    collections: {
      rag_cdc: { total: cdc.length, byStatus: countByStatus(cdc), activeOrReviewed: cdc.filter((d) => d.status === 'active' || d.status === 'reviewed').length, latestUsableUpdatedAt: latestUsable(cdc), index: cdcIdx },
      rag_spec: { total: spec.length, byStatus: countByStatus(spec), activeOrReviewed: spec.filter((d) => d.status === 'active' || d.status === 'reviewed').length, latestUsableUpdatedAt: latestUsable(spec), index: specIdx },
    },
  });
}
