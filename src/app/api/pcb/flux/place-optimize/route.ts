import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { requireAdmin } from '@/lib/auth-admin';
import { prisma } from '@/lib/prisma';
import { appendProposal, getAdoptedFlux } from '@/lib/pcb/adopted-flux';
import { buildPlacementPrompt } from '@/lib/pcb/mgf-prompts';
import { parsePlacementProposal } from '@/lib/pcb/mgf-schemas';
import { verifyPlacement } from '@/lib/pcb/placement-verify';
import { optimizePlacement, type PlacementComponent } from '@/lib/pcb/placement';
import { MGF_PLACEMENT_RULES } from '@/lib/pcb/mgf';
import { callGroq } from '@/lib/ai/groq-client';
import { searchRag } from '@/lib/rag/store';

export const runtime = 'nodejs';
export const maxDuration = 300;

/**
 * A.6 - Optimisation du placement depuis le flux adopte :
 * prompt (amorce initiale + anchors + RAG + regles) -> LLM -> parsing strict ->
 * verification (chevauchement/cadre/anchors) -> optimizePlacement -> persistance.
 * Seules les propositions valides sont persistees.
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
  let ragHits: Awaited<ReturnType<typeof searchRag>>;
  try {
    ragHits = await searchRag('rag_spec', 'placement rules clearance grouping thermal', 5);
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

  const provider = process.env.PARTIVA_MGF_JUDGE_PROVIDER?.trim() || 'groq';
  let llmContent: string;
  try {
    const llmResponse = await callGroq([{ role: 'user', content: prompt }], undefined, {
      provider,
      maxTokens: 4096,
      temperature: 0,
      responseFormat: 'json_object',
      timeout: 120_000,
    });
    llmContent = llmResponse.content;
  } catch (e) {
    return NextResponse.json(
      {
        ok: false,
        error: `LLM ${provider}: ${e instanceof Error ? e.message : String(e)}`,
        stage: 'llm',
      },
      { status: 500 },
    );
  }

  let proposal;
  try {
    proposal = parsePlacementProposal(llmContent);
  } catch (e) {
    return NextResponse.json(
      {
        ok: false,
        error: `Parsing échoué: ${e instanceof Error ? e.message : String(e)}`,
        stage: 'parse',
      },
      { status: 422 },
    );
  }

  const verification = verifyPlacement(proposal.placement, adopted);
  if (!verification.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: `Placement invalide: ${verification.errors.join('; ')}`,
        stage: 'validation',
        errors: verification.errors,
      },
      { status: 422 },
    );
  }

  // Optimisation locale : la proposition LLM sert d'amorce a l'algorithme deterministe.
  const nets = await prisma.pcbNet.findMany({
    where: { projectId },
    select: { name: true, pins: true },
  });
  const byRef = new Map(adopted.components.map((c) => [c.ref.toUpperCase(), c]));
  const inputs: PlacementComponent[] = proposal.placement.map((p) => {
    const base = byRef.get(p.ref.toUpperCase());
    return {
      reference: p.ref,
      xMm: p.xMm,
      yMm: p.yMm,
      rotation: p.rotationDeg,
      hints: [base?.name, base?.footprint, base?.value].filter(Boolean).join(' '),
    };
  });
  const optimized = optimizePlacement(
    inputs,
    nets.map((n) => ({ name: n.name, pins: Array.isArray(n.pins) ? (n.pins as string[]) : [] })),
    adopted.board,
  );
  const components = optimized.map((o) => {
    const base = byRef.get(o.reference.toUpperCase());
    return {
      ref: o.reference,
      name: base?.name ?? o.reference,
      footprint: base?.footprint,
      value: base?.value,
      xMm: o.xMm,
      yMm: o.yMm,
      rotationDeg: o.rotation,
    };
  });
  const score =
    100 + Math.min(components.length, 25) + Math.min(adopted.components.length, 25);

  let record;
  try {
    record = await appendProposal(adopted.projectId, {
      runId: randomUUID(),
      components,
      score,
      rationale: proposal.rationale,
      ragHits: ragHits.map((h) => ({
        title: h.document.title,
        section: h.chunk.section,
        score: h.score,
      })),
    });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : 'Persistance impossible' },
      { status: 500 },
    );
  }

  console.info('[MGF][PLACE-OPTIMIZE]', {
    projectId,
    iteration: record.iteration,
    components: record.components.length,
    score: record.score,
    provider,
  });
  return NextResponse.json({
    ok: true,
    proposal: {
      iteration: record.iteration,
      runId: record.runId,
      components: record.components,
      score: record.score,
      rationale: record.rationale,
      ragHits: record.ragHits,
    },
    reference: {
      runId: adopted.runId,
      components: adopted.components,
      board: adopted.board,
    },
  });
}
