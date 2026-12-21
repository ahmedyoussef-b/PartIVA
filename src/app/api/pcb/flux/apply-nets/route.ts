import { NextResponse } from 'next/server';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { requireAdmin } from '@/lib/auth-admin';
import { prisma } from '@/lib/prisma';

export const runtime = 'nodejs';
export const maxDuration = 120;

interface GeneratedNetsFile {
  runId: string;
  projectId: string;
  nets: Array<{ name: string; pins: string[]; source?: string; status?: string }>;
}

/** P2.5 - applique une generation de nets : upsert (remplacement) dans PcbNet. */
export async function POST(req: Request) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }

  const body = (await req.json().catch(() => null)) as {
    projectId?: string;
    netsRunId?: string;
    mode?: 'all' | 'validated-only';
  } | null;
  const projectId = typeof body?.projectId === 'string' ? body.projectId.trim() : '';
  const netsRunId = typeof body?.netsRunId === 'string' ? body.netsRunId.trim() : '';
  const mode = body?.mode ?? 'all';
  if (!projectId || !netsRunId || !/^[a-zA-Z0-9_-]+$/.test(netsRunId)) {
    return NextResponse.json(
      { ok: false, error: 'projectId et netsRunId requis' },
      { status: 400 },
    );
  }
  if (mode !== 'all' && mode !== 'validated-only') {
    return NextResponse.json(
      { ok: false, error: "mode invalide (attendu: 'all' | 'validated-only')" },
      { status: 400 },
    );
  }

  const file = path.join(process.cwd(), 'data', 'pcb-flux', projectId, `${netsRunId}.json`);
  if (!existsSync(file)) {
    return NextResponse.json({ ok: false, error: 'Generation de nets introuvable' }, { status: 404 });
  }

  let data: GeneratedNetsFile;
  try {
    data = JSON.parse(readFileSync(file, 'utf8')) as GeneratedNetsFile;
  } catch {
    return NextResponse.json({ ok: false, error: 'Fichier de nets illisible' }, { status: 400 });
  }
  const nets = Array.isArray(data.nets) ? data.nets : [];
  const netsToApply = mode === 'validated-only' ? nets.filter((n) => n.status === 'validated') : nets;
  if (netsToApply.length === 0) {
    return NextResponse.json(
      {
        ok: false,
        error: mode === 'validated-only' ? 'Aucun net validé à appliquer' : 'Aucun net a appliquer',
      },
      { status: 400 },
    );
  }

  await prisma.pcbNet.deleteMany({ where: { projectId } });
  await prisma.pcbNet.createMany({
    data: netsToApply.map((n) => ({
      projectId,
      name: n.name,
      pins: n.pins as object,
      source: n.source ?? 'llm',
      status: n.status ?? 'proposed',
    })),
  });

  console.info('[MGF][APPLY-NETS]', { projectId, netsRunId, mode, count: netsToApply.length });
  return NextResponse.json({
    ok: true,
    count: netsToApply.length,
    mode,
    appliedNames: netsToApply.map((n) => n.name),
  });
}
