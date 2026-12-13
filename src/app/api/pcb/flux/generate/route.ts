import { NextResponse } from 'next/server';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { requireAdmin } from '@/lib/auth-admin';
import { prisma } from '@/lib/prisma';
import { runMfgGenerate, type MfgRagHit } from '@/lib/pcb/mgf';
import { searchRag } from '@/lib/rag/store';

export const runtime = 'nodejs';
export const maxDuration = 300;

export async function POST(req: Request) {
  const started = Date.now();
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }

  try {
    const body = (await req.json().catch(() => ({}))) as { projectId?: string };
    const projectId = typeof body.projectId === 'string' ? body.projectId.trim() : '';
    if (!projectId) {
      return NextResponse.json({ ok: false, error: 'projectId requis', stage: 'input' }, { status: 400 });
    }

    const project = await prisma.pcbProject.findUnique({
      where: { id: projectId },
      select: { id: true, description: true, initialDescription: true },
    });
    if (!project) {
      return NextResponse.json({ ok: false, error: 'Projet introuvable', stage: 'input' }, { status: 404 });
    }
    const cdcTechnique = (project.description ?? project.initialDescription ?? '').trim();
    if (!cdcTechnique) {
      return NextResponse.json(
        { ok: false, error: 'CDC technique vide : compilez le CDC avant le MGF', stage: 'input' },
        { status: 400 },
      );
    }

    const result = await runMfgGenerate({
      projectId,
      cdcTechnique,
      deps: {
        searchRag: async (collection, query, limit) => {
          const hits = await searchRag(collection, query, limit);
          return hits.map(
            (h): MfgRagHit => ({
              collection: h.document.collection,
              title: h.document.title,
              section: h.chunk.section,
              content: h.chunk.content,
              score: h.score,
            }),
          );
        },
      },
    });

    const dir = path.join(process.cwd(), 'data', 'pcb-flux', projectId);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, `${result.runId}.json`), JSON.stringify(result, null, 2), 'utf8');

    console.info('[MGF][GENERATE]', {
      projectId,
      runId: result.runId,
      candidates: result.candidates.length,
      selectedId: result.selectedId,
      degraded: result.degraded,
    });
    return NextResponse.json({ ok: true, result, durationMs: Date.now() - started });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : 'Erreur interne MGF', stage: 'internal' },
      { status: 500 },
    );
  }
}
