import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth-admin';
import { getAdoptedFlux } from '@/lib/pcb/adopted-flux';
import { buildPlacementPrompt } from '@/lib/pcb/mgf-prompts';
import { MGF_PLACEMENT_RULES } from '@/lib/pcb/mgf';
import { searchRag } from '@/lib/rag/store';

export const runtime = 'nodejs';
export const maxDuration = 300;

/**
 * A.3 - Squelette : prepare le prompt d'optimisation du placement depuis le flux
 * adopte (amorce initiale). Aucun appel LLM, aucune persistance (A.6).
 */
export async function POST(req: Request) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }

  const body = (await req.json().catch(() => null)) as { projectId?: string } | null;
  const projectId = typeof body?.projectId === 'string' ? body.projectId.trim() : '';
  if (!projectId) {
    return NextResponse.json({ ok: false, error: 'projectId requis' }, { status: 400 });
  }

  const adopted = await getAdoptedFlux(projectId);
  if (!adopted) {
    return NextResponse.json({ ok: false, error: 'Aucun flux adopté' }, { status: 409 });
  }

  let prompt: string;
  let ragHitsCount = 0;
  try {
    const ragHits = await searchRag('rag_spec', 'placement rules clearance grouping thermal', 5);
    ragHitsCount = ragHits.length;
    prompt = buildPlacementPrompt({
      adopted,
      ragHits: ragHits.map((h) => ({
        collection: h.document.collection,
        title: h.document.title,
        section: h.chunk.section,
        score: h.score,
        content: h.chunk.content,
      })),
      rules: MGF_PLACEMENT_RULES,
    });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : 'Prompt impossible' },
      { status: 409 },
    );
  }

  // TODO A.6 : appel LLM + parsing + verification + persistance.
  return NextResponse.json({
    ok: true,
    _debug: {
      promptLength: prompt.length,
      componentsCount: adopted.components.length,
      anchorsCount: adopted.anchors.length,
      ragHitsCount,
    },
  });
}
