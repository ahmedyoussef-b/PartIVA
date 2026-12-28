import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { requireAdmin } from '@/lib/auth-admin';
import { prisma } from '@/lib/prisma';
import {
  appendPlacementCache,
  appendProposal,
  computePlacementInputHash,
  findPlacementCache,
  getAdoptedFlux,
  getFeedback,
  type AdoptedFlux,
} from '@/lib/pcb/adopted-flux';
import {
  buildComponentPlacementPrompt,
  buildConstrainedPlacementPrompt,
  buildCrossReviewPrompt,
  buildGlobalRefinementPrompt,
  buildTargetedCorrectionPrompt,
} from '@/lib/pcb/mgf-prompts';
import {
  parseComponentPlacement,
  parseCrossReview,
  parsePlacementProposal,
} from '@/lib/pcb/mgf-schemas';
import {
  verifyPlacement,
  computeAllLocalScores,
  estimateRoutability,
} from '@/lib/pcb/placement-verify';
import { optimizePlacement, type PlacementComponent } from '@/lib/pcb/placement';
import { MGF_PLACEMENT_RULES } from '@/lib/pcb/mgf';
import { callLlmWithRotation } from '@/lib/ai/groq-client';
import { ensureBoardFresh } from '@/lib/pcb/board-lock';
import { searchRag } from '@/lib/rag/store';
import { resolveMgfConsensusMode } from '@/lib/pcb/mgf-consensus';

export const runtime = 'nodejs';
export const maxDuration = 300;

const MAX_ATTEMPTS = 2;

/**
 * A.7 - Placement composant par composant :
 * anchors figes -> pour chaque composant movable, LLM (1 composant) + verification
 * de l'etat partiel + relance avec feedback (max 2 essais) -> optimisation locale
 * (anchors re-epingles) -> verification finale -> persistance si valide.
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
  if (adopted.components.length === 0) {
    return NextResponse.json({ ok: false, error: 'Flux adopté sans composant' }, { status: 409 });
  }

  // Phase A - etat du plateau verifie avant tout jugement MGF.
  const boardProject = await prisma.pcbProject.findUnique({
    where: { id: projectId },
    select: { kicadFilePath: true },
  });
  const freshness = ensureBoardFresh(
    process.env.PARTIVA_KICAD_BOARD?.trim() || boardProject?.kicadFilePath || null,
  );
  if (!freshness.ok) {
    return NextResponse.json(
      { ok: false, error: freshness.reason ?? 'Plateau indisponible', stage: 'board-freshness' },
      { status: 409 },
    );
  }

  let ragHits: Awaited<ReturnType<typeof searchRag>>;
  try {
    ragHits = await searchRag('rag_spec', 'placement rules clearance grouping thermal', 5);
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : 'RAG indisponible' },
      { status: 409 },
    );
  }
  const mappedRagHits = ragHits.map((h) => ({
    collection: h.document.collection,
    title: h.document.title,
    section: h.chunk.section,
    score: h.score,
    content: h.chunk.content,
  }));

  const providersPool = (process.env.PARTIVA_MGF_PROVIDERS ?? 'groq,gemini,cloudflare')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  // C.5 - cache : verifie AVANT tout appel LLM.
  const inputHash = computePlacementInputHash({
    components: adopted.components,
    board: adopted.board,
    rules: MGF_PLACEMENT_RULES,
    ragHits: ragHits.map((h) => ({
      title: h.document.title,
      section: h.chunk.section,
      score: h.score,
    })),
  });
  const cached = await findPlacementCache(projectId, inputHash);
  if (cached) {
    console.info('[MGF][PLACE-OPTIMIZE][CACHE-HIT]', { projectId, hash: inputHash.slice(0, 12) });
    return NextResponse.json({
      ok: true,
      proposal: cached.proposal,
      reference: { runId: adopted.runId, components: adopted.components, board: adopted.board },
      cached: true,
    });
  }

  const anchors = adopted.components.filter((c) => adopted.anchors.includes(c.ref));
  const movable = adopted.components.filter((c) => !adopted.anchors.includes(c.ref));
  // C.2 : 3 dernieres paires de preferences utilisateur injectees dans le prompt.
  const feedback = (await getFeedback(projectId)).slice(-3).map((f) => ({
    rejectedComponents: f.rejectedComponents,
    appliedComponents: f.appliedComponents,
    reason: f.reason,
  }));

  const placedSoFar = anchors.map((a) => ({
    ref: a.ref,
    xMm: a.xMm,
    yMm: a.yMm,
    rotationDeg: a.rotationDeg,
  }));
  const errors: string[] = [];
  const rationales: string[] = [];

  for (const component of movable) {
    let placed = false;
    let lastError: string | undefined;

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      const prompt = buildComponentPlacementPrompt({
        adopted,
        targetComponent: {
          ref: component.ref,
          name: component.name,
          footprint: component.footprint,
          value: component.value,
        },
        placedSoFar,
        ragHits: mappedRagHits,
        rules: MGF_PLACEMENT_RULES,
        previousError: lastError,
        feedback,
      });

      let content: string;
      try {
        // Rotation multi-provider + backoff (429 -> cooldown du provider).
        const llm = await callLlmWithRotation([{ role: 'user', content: prompt }], {
          providers: providersPool,
          maxTokens: 1024,
          temperature: 0,
        });
        content = llm.content;
      } catch (e) {
        lastError = `LLM: ${e instanceof Error ? e.message : String(e)}`;
        break; // tous les providers en echec : composant suivant
      }

      let parsed;
      try {
        parsed = parseComponentPlacement(content);
      } catch (e) {
        lastError = `Parsing échoué: ${e instanceof Error ? e.message : String(e)}`;
        continue;
      }
      if (parsed.ref.toUpperCase() !== component.ref.toUpperCase()) {
        lastError = `ref inattendue: ${parsed.ref} (attendu ${component.ref})`;
        continue;
      }

      const candidate = [
        ...placedSoFar,
        { ref: parsed.ref, xMm: parsed.xMm, yMm: parsed.yMm, rotationDeg: parsed.rotationDeg },
      ];
      // Verification partielle : on ne compare qu'aux composants deja places.
      const placedRefs = new Set(candidate.map((p) => p.ref.toUpperCase()));
      const partialAdopted: AdoptedFlux = {
        ...adopted,
        components: adopted.components.filter((c) => placedRefs.has(c.ref.toUpperCase())),
      };
      const verification = verifyPlacement(candidate, partialAdopted);
      if (verification.ok) {
        placedSoFar.push(candidate[candidate.length - 1]!);
        rationales.push(parsed.rationale);
        placed = true;
        break;
      }
      lastError = verification.errors.join('; ');
    }

    if (!placed) {
      errors.push(
        `Composant ${component.ref} : échec après ${MAX_ATTEMPTS} tentatives (${lastError})`,
      );
    }
  }

  if (errors.length > 0) {
    return NextResponse.json(
      { ok: false, error: 'Placement incomplet', errors, stage: 'component-placement' },
      { status: 422 },
    );
  }

  // Optimisation locale des seuls movables, puis re-epinglage des anchors.
  const nets = await prisma.pcbNet.findMany({
    where: { projectId },
    select: { name: true, pins: true },
  });
  const byRef = new Map(adopted.components.map((c) => [c.ref.toUpperCase(), c]));
  const movablePlaced = placedSoFar.filter(
    (p) => !adopted.anchors.some((a) => a.toUpperCase() === p.ref.toUpperCase()),
  );
  const inputs: PlacementComponent[] = movablePlaced.map((p) => {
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

  const components = [
    ...anchors.map((a) => ({
      ref: a.ref,
      name: a.name,
      footprint: a.footprint,
      value: a.value,
      xMm: a.xMm,
      yMm: a.yMm,
      rotationDeg: a.rotationDeg,
    })),
    ...optimized.map((o) => {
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
    }),
  ];

  // C.4 (additif) - raffinement global + cross-review ; la boucle A.7 reste la base.
  {
    const assembled = components.map((c) => ({
      ref: c.ref,
      xMm: c.xMm,
      yMm: c.yMm,
      rotationDeg: c.rotationDeg,
    }));
    const refinementProviders = ['gemini', 'cloudflare'];
    const refinements = await Promise.all(
      refinementProviders.map(async (refProvider) => {
        try {
          const refinementPrompt = buildGlobalRefinementPrompt({
            assembledPlacement: assembled,
            adopted,
            rules: MGF_PLACEMENT_RULES,
            ragHits: mappedRagHits,
            feedbacks: feedback,
          });
          const response = await callLlmWithRotation(
            [{ role: 'user', content: refinementPrompt }],
            { providers: [refProvider], maxTokens: 4096, temperature: 0.3 },
          );
          const parsed = parsePlacementProposal(response.content);
          const verification = verifyPlacement(parsed.placement, adopted);
          return {
            source: refProvider,
            components: parsed.placement,
            rationale: parsed.rationale,
            valid: verification.ok,
          };
        } catch {
          return { source: refProvider, components: [], rationale: '', valid: false };
        }
      }),
    );

    const consensusCandidates = [
      {
        source: 'assembled',
        components: assembled,
        rationale: 'Placement composant par composant (A.7)',
        valid: true,
      },
      ...refinements.filter((r) => r.valid),
    ];

    let selectedPlacement = assembled;
    if (consensusCandidates.length > 1) {
      try {
        const reviewPrompt = buildCrossReviewPrompt({
          proposals: consensusCandidates.map((c) => ({
            source: c.source,
            components: c.components,
            rationale: c.rationale,
          })),
          adopted,
          rules: MGF_PLACEMENT_RULES,
        });
        const reviewResponse = await callLlmWithRotation(
          [{ role: 'user', content: reviewPrompt }],
          { providers: ['groq'], maxTokens: 1024, temperature: 0 },
        );
        const review = parseCrossReview(reviewResponse.content);
        selectedPlacement =
          consensusCandidates.find((c) => c.source === review.selectedSource)?.components ??
          assembled;
      } catch {
        selectedPlacement = assembled; // repli : placement A.7
      }
    }

    // Applique la proposition retenue en conservant noms/empreintes de l'assemblage.
    const selectedByRef = new Map(selectedPlacement.map((p) => [p.ref.toUpperCase(), p]));
    components.splice(
      0,
      components.length,
      ...components.map((c) => {
        const p = selectedByRef.get(c.ref.toUpperCase());
        return p ? { ...c, xMm: p.xMm, yMm: p.yMm, rotationDeg: p.rotationDeg } : c;
      }),
    );
  }

  // C.7 - consensus par composant (flag PARTIVA_MGF_CONSENSUS_MODE: off|single|full, defaut single).
  const consensusMode = resolveMgfConsensusMode(process.env.PARTIVA_MGF_CONSENSUS_MODE);
  console.info('[PCB:PLACE-OPTIMIZE] consensus mode', { projectId, consensusMode });
  if (consensusMode !== 'off') {
    const CONSENSUS_PROVIDERS =
      consensusMode === 'full' ? ['groq', 'gemini', 'cloudflare'] : ['groq'];
    const DIVERGENCE_MM = 10;
    const median = (values: number[]) => {
      const sorted = [...values].sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      return sorted.length % 2 === 0
        ? ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2
        : (sorted[mid] ?? 0);
    };
    const anchorRefs = new Set(adopted.anchors.map((a) => a.toUpperCase()));
    const anchorPlacement = components
      .filter((c) => anchorRefs.has(c.ref.toUpperCase()))
      .map((c) => ({ ref: c.ref, xMm: c.xMm, yMm: c.yMm, rotationDeg: c.rotationDeg }));
    const consensusPlacement: Array<{
      ref: string;
      xMm: number;
      yMm: number;
      rotationDeg: number;
    }> = [];
    const accepted = (candidate: {
      ref: string;
      xMm: number;
      yMm: number;
      rotationDeg: number;
    }) => {
      const all = [...anchorPlacement, ...consensusPlacement, candidate];
      const refs = new Set(all.map((p) => p.ref.toUpperCase()));
      const partial: AdoptedFlux = {
        ...adopted,
        components: adopted.components.filter((c) => refs.has(c.ref.toUpperCase())),
      };
      return verifyPlacement(all, partial).ok;
    };

    for (const component of adopted.components.filter(
      (c) => !anchorRefs.has(c.ref.toUpperCase()),
    )) {
      const attempts = await Promise.all(
        CONSENSUS_PROVIDERS.map(async (consensusProvider) => {
          try {
            const prompt = buildComponentPlacementPrompt({
              adopted,
              targetComponent: component,
              placedSoFar: [...anchorPlacement, ...consensusPlacement],
              ragHits: mappedRagHits,
              rules: MGF_PLACEMENT_RULES,
              feedback,
            });
            const response = await callLlmWithRotation([{ role: 'user', content: prompt }], {
              providers: [consensusProvider],
              maxTokens: 1024,
              temperature: 0.7,
            });
            const parsed = parseComponentPlacement(response.content);
            return { success: true as const, ...parsed };
          } catch {
            return { success: false as const };
          }
        }),
      );

      const xs: number[] = [];
      const ys: number[] = [];
      const rots: number[] = [];
      for (const a of attempts) {
        if (a.success) {
          xs.push(a.xMm);
          ys.push(a.yMm);
          rots.push(a.rotationDeg);
        }
      }

      const existing = components.find((c) => c.ref.toUpperCase() === component.ref.toUpperCase());
      const fallback = existing
        ? {
            ref: existing.ref,
            xMm: existing.xMm,
            yMm: existing.yMm,
            rotationDeg: existing.rotationDeg,
          }
        : null;

      if (xs.length === 0) {
        if (fallback) consensusPlacement.push(fallback);
        continue;
      }

      const medianX = median(xs);
      const medianY = median(ys);
      const medianRot = median(rots);
      const spread = Math.max(
        ...xs.map((x, i) =>
          Math.max(Math.abs(x - medianX), Math.abs((ys[i] ?? medianY) - medianY)),
        ),
      );

      if (spread > DIVERGENCE_MM) {
        // Relance contrainte autour de la mediane.
        const constrainedPrompt = buildConstrainedPlacementPrompt({
          adopted,
          targetComponent: component,
          placedSoFar: [...anchorPlacement, ...consensusPlacement],
          ragHits: mappedRagHits,
          rules: MGF_PLACEMENT_RULES,
          constraints: {
            minX: Math.max(adopted.board.originX, medianX - 5),
            maxX: Math.min(adopted.board.originX + adopted.board.widthMm, medianX + 5),
            minY: Math.max(adopted.board.originY, medianY - 5),
            maxY: Math.min(adopted.board.originY + adopted.board.heightMm, medianY + 5),
          },
        });
        try {
          const response = await callLlmWithRotation(
            [{ role: 'user', content: constrainedPrompt }],
            { maxTokens: 1024, temperature: 0 },
          );
          const parsed = parseComponentPlacement(response.content);
          const candidate = {
            ref: component.ref,
            xMm: parsed.xMm,
            yMm: parsed.yMm,
            rotationDeg: parsed.rotationDeg,
          };
          consensusPlacement.push(
            accepted(candidate)
              ? candidate
              : { ref: component.ref, xMm: medianX, yMm: medianY, rotationDeg: medianRot },
          );
        } catch {
          consensusPlacement.push({
            ref: component.ref,
            xMm: medianX,
            yMm: medianY,
            rotationDeg: medianRot,
          });
        }
      } else {
        const candidate = {
          ref: component.ref,
          xMm: medianX,
          yMm: medianY,
          rotationDeg: medianRot,
        };
        if (accepted(candidate)) consensusPlacement.push(candidate);
        else if (fallback) consensusPlacement.push(fallback);
      }
    }

    const consensusByRef = new Map(consensusPlacement.map((p) => [p.ref.toUpperCase(), p]));
    components.splice(
      0,
      components.length,
      ...components.map((c) => {
        const p = consensusByRef.get(c.ref.toUpperCase());
        return p ? { ...c, xMm: p.xMm, yMm: p.yMm, rotationDeg: p.rotationDeg } : c;
      }),
    );
  }

  // C.6 - correction ciblee des composants fautifs (score local < 50, max 3 iterations).
  {
    const netsMapped = nets.map((n) => ({
      ref: n.name,
      connections: (Array.isArray(n.pins) ? (n.pins as string[]) : []).map((pin) => {
        const [component, pinNumber] = String(pin).split('.');
        return { component: component ?? '', pin: pinNumber ?? '' };
      }),
    }));
    const toFaulty = (scores: ReturnType<typeof computeAllLocalScores>) =>
      scores
        .filter((ls) => ls.score < 50)
        .map((ls) => {
          const comp = adopted.components.find((c) => c.ref.toUpperCase() === ls.ref.toUpperCase());
          return {
            ref: ls.ref,
            name: comp?.name ?? ls.ref,
            footprint: comp?.footprint,
            value: comp?.value,
            localScore: ls.score,
            reasons: ls.reasons,
          };
        });

    let current = components.map((c) => ({
      ref: c.ref,
      xMm: c.xMm,
      yMm: c.yMm,
      rotationDeg: c.rotationDeg,
    }));
    let best = current.map((c) => ({ ...c }));
    let bestGood = computeAllLocalScores(best, adopted, netsMapped).filter(
      (s) => s.score >= 50,
    ).length;
    let remaining = toFaulty(computeAllLocalScores(current, adopted, netsMapped));
    let iteration = 0;

    while (remaining.length > 0 && iteration < 3) {
      iteration++;
      try {
        const correctionPrompt = buildTargetedCorrectionPrompt({
          adopted,
          faultyComponents: remaining,
          placedSoFar: current.filter(
            (c) => !remaining.some((f) => f.ref.toUpperCase() === c.ref.toUpperCase()),
          ),
          ragHits: mappedRagHits,
          rules: MGF_PLACEMENT_RULES,
        });
        const response = await callLlmWithRotation([{ role: 'user', content: correctionPrompt }], {
          maxTokens: 2048,
          temperature: 0,
        });
        const parsed = parsePlacementProposal(response.content);

        const unexpected = parsed.placement.filter(
          (p) => !remaining.some((f) => f.ref.toUpperCase() === p.ref.toUpperCase()),
        );
        if (unexpected.length > 0) {
          throw new Error(
            `Le LLM a modifie des composants non fautifs: ${unexpected.map((r) => r.ref).join(', ')}`,
          );
        }

        current = current.map((c) => {
          const corrected = parsed.placement.find(
            (p) => p.ref.toUpperCase() === c.ref.toUpperCase(),
          );
          return corrected
            ? { ...c, xMm: corrected.xMm, yMm: corrected.yMm, rotationDeg: corrected.rotationDeg }
            : c;
        });

        const scores = computeAllLocalScores(current, adopted, netsMapped);
        const good = scores.filter((s) => s.score >= 50).length;
        if (good >= bestGood) {
          best = current.map((c) => ({ ...c }));
          bestGood = good;
        }
        remaining = toFaulty(scores);
      } catch {
        break; // echec ou garde violee : on garde le meilleur placement connu
      }
    }

    components.splice(
      0,
      components.length,
      ...components.map((c) => {
        const b = best.find((p) => p.ref.toUpperCase() === c.ref.toUpperCase());
        return b ? { ...c, xMm: b.xMm, yMm: b.yMm, rotationDeg: b.rotationDeg } : c;
      }),
    );
  }

  // Verification finale : le placement optimise doit rester valide.
  const finalVerification = verifyPlacement(
    components.map((c) => ({ ref: c.ref, xMm: c.xMm, yMm: c.yMm, rotationDeg: c.rotationDeg })),
    adopted,
  );
  if (!finalVerification.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: `Placement final invalide: ${finalVerification.errors.join('; ')}`,
        stage: 'final-validation',
        errors: finalVerification.errors,
      },
      { status: 422 },
    );
  }

  const score = 100 + Math.min(components.length, 25) + Math.min(adopted.components.length, 25);

  // C.3 - proxy de routabilite : rejet si congestion > 80 %.
  const routability = estimateRoutability(
    components.map((c) => ({ ref: c.ref, xMm: c.xMm, yMm: c.yMm, rotationDeg: c.rotationDeg })),
    adopted,
    nets.map((n) => ({
      ref: n.name,
      connections: (Array.isArray(n.pins) ? (n.pins as string[]) : []).map((pin) => {
        const [component, pinNumber] = String(pin).split('.');
        return { component: component ?? '', pin: pinNumber ?? '' };
      }),
    })),
  );
  if (routability.congestion > 0.8) {
    return NextResponse.json(
      {
        ok: false,
        error: 'Congestion trop élevée',
        stage: 'routability',
        congestion: routability.congestion,
        warnings: routability.warnings,
      },
      { status: 422 },
    );
  }

  // Scores locaux par composant (stockes avec la proposition).
  const localScores = computeAllLocalScores(
    components.map((c) => ({ ref: c.ref, xMm: c.xMm, yMm: c.yMm, rotationDeg: c.rotationDeg })),
    adopted,
    nets.map((n) => ({
      ref: n.name,
      connections: (Array.isArray(n.pins) ? (n.pins as string[]) : []).map((pin) => {
        const [component, pinNumber] = String(pin).split('.');
        return { component: component ?? '', pin: pinNumber ?? '' };
      }),
    })),
  );

  let record;
  try {
    record = await appendProposal(adopted.projectId, {
      runId: randomUUID(),
      components,
      score,
      rationale: rationales.join(' | ').slice(0, 500) || 'Placement composant par composant.',
      ragHits: ragHits.map((h) => ({
        title: h.document.title,
        section: h.chunk.section,
        score: h.score,
      })),
      localScores,
      board: adopted.board,
    });
    await appendPlacementCache(projectId, {
      hash: inputHash,
      proposal: record,
      createdAt: new Date().toISOString(),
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
    anchors: anchors.length,
    score: record.score,
    providers: providersPool.join(','),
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
      localScores: record.localScores ?? [],
    },
    reference: {
      runId: adopted.runId,
      components: adopted.components,
      board: adopted.board,
    },
    cached: false,
  });
}
