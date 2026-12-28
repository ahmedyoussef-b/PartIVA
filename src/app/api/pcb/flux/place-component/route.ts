// Etape C - placement d'UN seul composant a la fois (1 appel LLM par composant).
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth-admin';
import { getDesign } from '@/lib/pcb/design/design-store';
import { getPlacementState, initPlacementState, setPlacementState } from '@/lib/pcb/placement-state';
import {
  fallbackPosition,
  markFixed,
  placedSoFar,
  synthesizeAdopted,
  targetsForRequest,
} from '@/lib/pcb/place-component';
import { setAdoptedFlux } from '@/lib/pcb/adopted-flux';
import { buildComponentPlacementPrompt } from '@/lib/pcb/mgf-prompts';
import { parseComponentPlacement } from '@/lib/pcb/mgf-schemas';
import { verifyPlacement, PLACEMENT_CLEARANCE_MM } from '@/lib/pcb/placement-verify';
import { buildPlacementVerdict } from '@/lib/pcb/placement-judge';
import { revalidateDependents } from '@/lib/pcb/place-cascade';
import { evaluateAssemblyRules } from '@/lib/pcb/assembly-rules';
import { evaluateQualityRules } from '@/lib/pcb/quality-rules';
import { MGF_PLACEMENT_RULES } from '@/lib/pcb/mgf';
import { callLlmWithRotation } from '@/lib/ai/groq-client';
import { searchRag } from '@/lib/rag/store';

export const runtime = 'nodejs';
export const maxDuration = 300;

export async function GET(req: Request) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }
  const { searchParams } = new URL(req.url);
  const projectId = (searchParams.get('projectId') ?? '').trim();
  if (!projectId) return NextResponse.json({ ok: false, error: 'projectId requis' }, { status: 400 });
  const state = (await getPlacementState(projectId)) ?? (await initPlacementState(projectId));
  return NextResponse.json({ ok: true, state });
}

export async function POST(req: Request) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    projectId?: string;
    ref?: string;
    all?: boolean;
    validate?: boolean;
  };
  const projectId = typeof body.projectId === 'string' ? body.projectId.trim() : '';
  if (!projectId) {
    return NextResponse.json({ ok: false, error: 'projectId requis' }, { status: 400 });
  }

  const design = await getDesign(projectId).catch(() => null);
  if (!design) {
    return NextResponse.json({ ok: false, error: 'DESIGN1 introuvable' }, { status: 404 });
  }
  let state = (await getPlacementState(projectId)) ?? (await initPlacementState(projectId));
  if (!state) {
    return NextResponse.json({ ok: false, error: 'Etat de placement indisponible' }, { status: 500 });
  }

  // Axe 7: validation explicite emplacement (marque tout fixed + verdict E.2/E.3).
  if (body.validate === true) {
    const validatedComponents = state.components.map((c) => ({ ...c, status: 'fixed' as const }));
    state = { ...state, components: validatedComponents };
    let assemblyRules: ReturnType<typeof evaluateAssemblyRules> | null = null;
    try {
      assemblyRules = evaluateAssemblyRules(state, design);
    } catch {
      // Non bloquant: règles d'assemblage E.2 best-effort.
    }
    let qualityRules: ReturnType<typeof evaluateQualityRules> | null = null;
    try {
      qualityRules = evaluateQualityRules(state, design, projectId);
    } catch {
      // Non bloquant: règles de qualité MGF-E3-a best-effort.
    }
    state = {
      ...state,
      validated: true,
      validatedAt: new Date().toISOString(),
      validationVerdict: {
        assembly: assemblyRules ? { globalOk: assemblyRules.globalOk, results: assemblyRules.results } : null,
        quality: qualityRules ? { globalOk: qualityRules.globalOk, results: qualityRules.results } : null,
      },
    };
    await setPlacementState(projectId, state);
    try {
      await setAdoptedFlux(synthesizeAdopted(state, design));
    } catch {
      // Non bloquant: la persistance adopted.json ne doit pas casser la validation.
    }
    return NextResponse.json({
      ok: true,
      state,
      validated: true,
      verdict: { assembly: assemblyRules, quality: qualityRules },
      done: true,
    });
  }

  const refs = targetsForRequest(state, { ref: body.ref, all: body.all === true });
  if (refs.length === 0) {
    return NextResponse.json({ ok: true, state, placed: [], done: true });
  }

  const rules = design.placement.rules?.length ? design.placement.rules : MGF_PLACEMENT_RULES;
  let ragHits: Awaited<ReturnType<typeof searchRag>> = [];
  try {
    ragHits = await searchRag('rag_spec', 'placement règles d art clearance regroupement', 5);
  } catch {
    // RAG non bloquant : le placement reste deterministe.
  }
  const mappedRagHits = ragHits.map((h) => ({
    collection: h.document.collection,
    title: h.document.title,
    section: h.chunk.section,
    score: h.score,
    content: h.chunk.content,
  }));
  // Axe 6: persister le nombre de hits RAG (pattern CDC: count).
  state.ragHitsCount = mappedRagHits.length;

  const cascades: Array<{
    movedRef: string;
    ref: string;
    from: { x: number; y: number };
    to: { x: number; y: number };
    rationale: string;
  }> = [];
  const placed: Array<{
    ref: string;
    xMm: number;
    yMm: number;
    rotationDeg: number;
    score: number;
    rationale: string;
    source: 'llm' | 'fallback';
    fallbackReason?: 'llm_rejected' | 'llm_unavailable';
  }> = [];

  const footprintsByRef: Record<string, string | undefined> = {};
  for (const c of design.netlist?.components ?? []) {
    footprintsByRef[c.ref] = c.footprint;
    footprintsByRef[c.ref.trim().toUpperCase()] = c.footprint;
  }

  for (const ref of refs) {
    const initial = design.placement.components.find(
      (c) => c.ref.trim().toUpperCase() === ref.trim().toUpperCase(),
    );
    const adopted = synthesizeAdopted(state, design);
    const fixed = placedSoFar(state, ref);

    let point: { xMm: number; yMm: number; rotationDeg: number } | null = null;
    let rationale = '';
    let source: 'llm' | 'fallback' = 'fallback';
    let ruleViolation: string | null = null;
    let verdictScore: number | null = null;
    let fallbackReason: 'llm_rejected' | 'llm_unavailable' | null = null;
    let llmCalled = false;

    try {
      const prompt = buildComponentPlacementPrompt({
        adopted,
        targetComponent: {
          ref,
          name: initial?.name ?? ref,
          footprint: footprintsByRef[ref] ?? initial?.name,
        },
        placedSoFar: fixed,
        ragHits: mappedRagHits,
        rules,
      });
      // UN seul appel LLM par composant (pas de fan-out 3 IA ni de juge global).
      const llm = await callLlmWithRotation([{ role: 'user', content: prompt }], {
        providers: ['gemini', 'groq', 'cloudflare'],
        maxTokens: 512,
        temperature: 0,
      });
      llmCalled = true;
      const parsed = parseComponentPlacement(llm.content);
      if (parsed.ref.trim().toUpperCase() === ref.trim().toUpperCase()) {
        const candidate = adopted.components.map((c) =>
          c.ref.trim().toUpperCase() === ref.trim().toUpperCase()
            ? { ...c, xMm: parsed.xMm, yMm: parsed.yMm, rotationDeg: parsed.rotationDeg }
            : { ref: c.ref, xMm: c.xMm, yMm: c.yMm, rotationDeg: c.rotationDeg },
        );
        if (verifyPlacement(candidate, adopted).ok) {
          // Etape D : juge DETERMINISTE (aucun 2e appel LLM). Il combine scores
          // locaux, routabilite HPWL et regles DESIGN1 et produit une rationale FR.
          const verdict = buildPlacementVerdict(
            {
              ref,
              xMm: parsed.xMm,
              yMm: parsed.yMm,
              rotationDeg: parsed.rotationDeg,
            },
            fixed,
            design,
            state,
          );
          if (verdict.accepted) {
            point = { xMm: parsed.xMm, yMm: parsed.yMm, rotationDeg: parsed.rotationDeg };
            rationale = verdict.rationale;
            verdictScore = verdict.score;
            source = 'llm';
          } else {
            ruleViolation = verdict.rationale;
          }
        }
      }
    } catch {
      // Budget LLM epuise ou provider indisponible : repli deterministe.
      if (!llmCalled) fallbackReason = 'llm_unavailable';
    }

    if (!point) {
      if (!fallbackReason) fallbackReason = llmCalled ? 'llm_rejected' : 'llm_unavailable';
      point = fallbackPosition(state, ref, { reoptimize: !!body.ref, footprintsByRef, clearanceMm: PLACEMENT_CLEARANCE_MM });
      if (!point) {
        return NextResponse.json(
          {
            ok: false,
            error: 'placement_failed',
            reason: 'no_safe_position',
            details: { ref, tried: 400, clearanceMm: PLACEMENT_CLEARANCE_MM },
          },
          { status: 422 },
        );
      }
      rationale = ruleViolation
        ? `${ruleViolation} - repli déterministe (LLM appelé, verdict rejeté) : ${ref} positionné à (${point.xMm}, ${point.yMm}) mm en respectant les composants déjà fixés.`
        : fallbackReason === 'llm_rejected'
          ? `Placement deterministe de repli (LLM appelé mais réponse inutilisable/rejetée) : ${ref} positionné à (${point.xMm}, ${point.yMm}) mm en fonction des composants déjà fixés.`
          : `Placement déterministe de repli (LLM indisponible) : ${ref} positionné à (${point.xMm}, ${point.yMm}) mm en fonction des composants déjà fixés.`;
    } else {
      // Garde commune (LLM path): verifier bbox/clearance avant fixation.
      const candidate = adopted.components.map((c) =>
        c.ref.trim().toUpperCase() === ref.trim().toUpperCase()
          ? { ...c, xMm: point!.xMm, yMm: point!.yMm, rotationDeg: point!.rotationDeg }
          : { ref: c.ref, xMm: c.xMm, yMm: c.yMm, rotationDeg: c.rotationDeg },
      );
      const v = verifyPlacement(candidate, adopted);
      if (!v.ok) {
        const alt = fallbackPosition(state, ref, { reoptimize: !!body.ref, footprintsByRef, clearanceMm: PLACEMENT_CLEARANCE_MM });
        if (!alt) {
          return NextResponse.json(
            { ok: false, error: 'placement_failed', reason: 'no_safe_position', details: { ref, tried: 400, clearanceMm: PLACEMENT_CLEARANCE_MM, verifyErrors: v.errors } },
            { status: 422 },
          );
        }
        point = alt;
        source = 'fallback';
        fallbackReason = 'llm_rejected';
        rationale = `Placement LLM rejete par verification bbox/clearance (${v.errors.join('; ')}) - repli deterministe: ${ref} positionne a (${point.xMm}, ${point.yMm}) mm.`;
      }
    }

    const finalScore = source === 'llm' && verdictScore !== null ? verdictScore : 70;
    state = markFixed(state, ref, point, finalScore, rationale, !body.ref);
    // Re-optimisation : re-valider les fixed dependants (R1/R2/C1/C2 vs U1).
    const cascade = body.ref ? revalidateDependents(state, ref, design) : null;
    if (cascade) state = cascade.state;
    if (cascade?.changed.length) {
      rationale = `${rationale} | cascade: ${cascade.changed.map((c) => c.ref).join(',')}`;
    }
    await setPlacementState(projectId, state);
    placed.push({ ref, ...point, score: finalScore, rationale, source, ...(source === 'fallback' && fallbackReason ? { fallbackReason } : {}) });
    if (cascade) cascades.push(...cascade.changed.map((c) => ({ ...c, movedRef: ref })));
  }

  let assemblyRules: ReturnType<typeof evaluateAssemblyRules> | null = null;
  try {
    assemblyRules = state ? evaluateAssemblyRules(state, design) : null;
  } catch {
    // Non bloquant: règles d'assemblage E.2 best-effort.
  }
  let qualityRules: ReturnType<typeof evaluateQualityRules> | null = null;
  try {
    qualityRules = state ? evaluateQualityRules(state, design, projectId) : null;
  } catch {
    // Non bloquant: règles de qualité MGF-E3-a best-effort.
  }

  const allFixed = !!state && state.components.length > 0 && state.components.every((c) => c.status === 'fixed');
  if (allFixed && state) {
    try {
      await setAdoptedFlux(synthesizeAdopted(state, design));
    } catch {
      // Non bloquant: la persistance adopted.json ne doit pas casser le placement.
    }
  }

  return NextResponse.json({
    ok: true,
    state,
    placed,
    cascades,
    assemblyRules,
    qualityRules,
    done: placed.every((p) => state!.components.find((c) => c.ref === p.ref)?.status === 'fixed'),
  });
}
