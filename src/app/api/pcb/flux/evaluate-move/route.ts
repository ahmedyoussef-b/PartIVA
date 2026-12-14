import { NextResponse } from 'next/server';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { requireAdmin } from '@/lib/auth-admin';
import { prisma } from '@/lib/prisma';
import { ensureBoardFresh } from '@/lib/pcb/board-lock';
import { getAdoptedFlux } from '@/lib/pcb/adopted-flux';
import { AUTO_ADJUST_MAX_MM, evaluateMove } from '@/lib/pcb/move-evaluation';
import { buildMoveEvaluationPrompt } from '@/lib/pcb/mgf-prompts';
import { parseMoveVerdict } from '@/lib/pcb/mgf-schemas';
import { MGF_PLACEMENT_RULES } from '@/lib/pcb/mgf';
import { callLlmWithRotation } from '@/lib/ai/groq-client';
import { searchRag } from '@/lib/rag/store';

export const runtime = 'nodejs';
export const maxDuration = 120;

interface MoveBody {
  projectId?: string;
  componentRef?: string;
  newPosition?: { x?: number; y?: number };
  mode?: 'manual' | 'auto-adjust';
}

async function appendMoveAudit(
  projectId: string,
  runId: string,
  entry: Record<string, unknown>,
): Promise<void> {
  const file = path.join(
    process.cwd(),
    'data',
    'pcb-flux',
    projectId,
    `audit-moves-${runId}.json`,
  );
  let entries: unknown[] = [];
  try {
    const parsed = JSON.parse(await fs.readFile(file, 'utf8')) as unknown;
    if (Array.isArray(parsed)) entries = parsed;
  } catch {
    entries = [];
  }
  entries.push({ ts: new Date().toISOString(), actor: 'admin', ...entry });
  await fs.writeFile(file, JSON.stringify(entries, null, 2), 'utf8');
}

/**
 * Phase C - juge un deplacement de composant sans ecrire le plateau :
 * ensureBoardFresh -> garde mode/placement -> score multi-criteres explicable
 * -> decision (seuils 70 manuel / 80 auto) -> suggestion (manuel) -> audit.
 */
export async function POST(req: Request) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }

  const body = (await req.json().catch(() => null)) as MoveBody | null;
  const projectId = typeof body?.projectId === 'string' ? body.projectId.trim() : '';
  const componentRef = typeof body?.componentRef === 'string' ? body.componentRef.trim() : '';
  const mode = body?.mode;
  const x = body?.newPosition?.x;
  const y = body?.newPosition?.y;
  if (
    !projectId ||
    !componentRef ||
    typeof x !== 'number' ||
    typeof y !== 'number' ||
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    (mode !== 'manual' && mode !== 'auto-adjust')
  ) {
    return NextResponse.json(
      { ok: false, error: 'projectId, componentRef, newPosition {x,y} et mode (manual|auto-adjust) requis' },
      { status: 400 },
    );
  }

  const project = await prisma.pcbProject.findUnique({
    where: { id: projectId },
    select: { kicadFilePath: true },
  });
  if (!project) {
    return NextResponse.json({ ok: false, error: 'Projet introuvable' }, { status: 404 });
  }

  const freshness = ensureBoardFresh(
    process.env.PARTIVA_KICAD_BOARD?.trim() || project.kicadFilePath || null,
  );
  if (!freshness.ok) {
    return NextResponse.json(
      { ok: false, stage: 'board-freshness', error: freshness.reason ?? 'Plateau indisponible' },
      { status: 409 },
    );
  }

  const adopted = await getAdoptedFlux(projectId);
  // Proxy serveur de `appliedRunId != null` : l'application du placement ecrit adopted.json.
  const placementApplied = !!adopted;
  if (mode === 'manual' && placementApplied) {
    return NextResponse.json(
      {
        ok: false,
        stage: 'placement-locked',
        error: 'Placement verrouillé : déplacement manuel désactivé après Placement appliqué.',
      },
      { status: 409 },
    );
  }
  if (mode === 'auto-adjust' && !placementApplied) {
    return NextResponse.json(
      {
        ok: false,
        stage: 'placement-locked',
        error: 'Ajustement automatique réservé au placement appliqué.',
      },
      { status: 409 },
    );
  }
  if (!adopted) {
    return NextResponse.json({ ok: false, error: 'Aucun flux adopté' }, { status: 409 });
  }

  const current = adopted.components.find(
    (c) => c.ref.toUpperCase() === componentRef.toUpperCase(),
  );
  if (!current) {
    return NextResponse.json(
      { ok: false, error: `Composant ${componentRef} introuvable dans le flux adopté` },
      { status: 404 },
    );
  }

  if (mode === 'auto-adjust') {
    const distance = Math.hypot(x - current.xMm, y - current.yMm);
    if (distance > AUTO_ADJUST_MAX_MM) {
      return NextResponse.json(
        {
          ok: false,
          stage: 'bounded',
          error: `Déplacement automatique borné à ${AUTO_ADJUST_MAX_MM} mm (demandé ${distance.toFixed(2)} mm)`,
        },
        { status: 422 },
      );
    }
  }

  const nets = await prisma.pcbNet.findMany({
    where: { projectId },
    select: { name: true, pins: true },
  });
  const evaluation = evaluateMove({
    componentRef,
    newPosition: { x, y },
    components: adopted.components.map((c) => ({
      ref: c.ref,
      xMm: c.xMm,
      yMm: c.yMm,
      rotationDeg: c.rotationDeg,
    })),
    adopted,
    nets: nets.map((n) => ({
      name: n.name,
      pins: Array.isArray(n.pins) ? (n.pins as string[]) : [],
    })),
    mode,
  });

  // Jugement MGF : IA + RAG + etat initial du flux (le geometrique est un critere).
  let aiVerdict: { decision: 'validated' | 'rejected'; score: number; rationale: string } | null =
    null;
  let aiError: string | undefined;
  try {
    const ragHits = (await searchRag('rag_spec', `${componentRef} placement clearance routing`, 5)).map(
      (h) => ({
        collection: h.document.collection,
        title: h.document.title,
        section: h.chunk.section,
        score: h.score,
        content: h.chunk.content,
      }),
    );
    const prompt = buildMoveEvaluationPrompt({
      adopted,
      componentRef,
      from: { x: current.xMm, y: current.yMm },
      to: { x, y },
      geometric: { score: evaluation.score, criteria: evaluation.criteria },
      ragHits,
      rules: MGF_PLACEMENT_RULES,
    });
    const response = await callLlmWithRotation([{ role: 'user', content: prompt }], {
      maxTokens: 1024,
      temperature: 0,
    });
    aiVerdict = parseMoveVerdict(response.content);
  } catch (e) {
    aiError = e instanceof Error ? e.message : String(e);
  }

  // Garde geometrique disqualifiante bloquante ; sinon l'IA tranche (repli geometrique).
  const geometricBlocking = evaluation.criteria.some(
    (c) => (c.id === 'overlap' || c.id === 'anchors') && c.score === 0,
  );
  const finalDecision = geometricBlocking
    ? 'rejected'
    : aiVerdict
      ? aiVerdict.decision
      : evaluation.decision;
  const finalScore = aiVerdict ? aiVerdict.score : evaluation.score;

  try {
    await appendMoveAudit(projectId, adopted.runId, {
      componentRef,
      from: { x: current.xMm, y: current.yMm },
      to: { x, y },
      mode,
      score: finalScore,
      geometricScore: evaluation.score,
      criteria: evaluation.criteria,
      decision: finalDecision,
      ai: aiVerdict,
      aiError,
      suggestion: evaluation.suggestion,
      appliedBy: mode === 'auto-adjust' ? 'mgf-auto' : 'user',
    });
  } catch {
    // l'audit ne doit pas bloquer le jugement
  }

  console.info('[MGF][EVALUATE-MOVE]', {
    projectId,
    componentRef,
    mode,
    score: evaluation.score,
    decision: evaluation.decision,
  });
  return NextResponse.json({
    ok: true,
    mode,
    decision: finalDecision,
    score: finalScore,
    geometricScore: evaluation.score,
    criteria: evaluation.criteria,
    ai: aiVerdict,
    aiError,
    suggestion: evaluation.suggestion,
  });
}
