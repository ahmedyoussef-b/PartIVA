import { NextResponse } from 'next/server';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { requireAdmin } from '@/lib/auth-admin';
import { prisma } from '@/lib/prisma';
import { ensureBoardFresh } from '@/lib/pcb/board-lock';
import { appendMoveAudit, getAdoptedFlux, readNetsRun, writeNetsRun } from '@/lib/pcb/adopted-flux';
import { buildSingleNetCorrectionPrompt } from '@/lib/pcb/mgf-prompts';
import { parseSingleNetCorrection } from '@/lib/pcb/mgf-schemas';
import { validateNetlist, type NetlistComponent } from '@/lib/pcb/netlist-validation';
import {
  findBestAutoAdjustCandidate,
  isAutoAdjustEnabled,
  isSpatialBlock,
} from '@/lib/pcb/move-evaluation';
import { callLlmWithRotation } from '@/lib/ai/groq-client';
import { searchRag } from '@/lib/rag/store';

export const runtime = 'nodejs';
export const maxDuration = 300;

/**
 * C-bis : quand la correction echoue pour un blocage SPATIAL, activer
 * findBestAutoAdjustCandidate + place/batch + audit `appliedBy: 'mgf-auto'`,
 * et exposer le bouton « Rejeter l'ajustement » (`user-reject`).
 * Pour l'instant le champ est toujours null (contrat d'API prepare).
 */
type AutoAdjustment = {
  componentRef: string;
  from: { x: number; y: number };
  to: { x: number; y: number };
  score: number;
  reason: string;
  /** true = le canvas est autorise a appliquer (flag PARTIVA_MGF_AUTO_ADJUST). */
  applied?: boolean;
} | null;

interface AuditEntry {
  ts: string;
  actor: string;
  targetNetName: string;
  from: string[];
  to: string[];
  regression: boolean;
  decision: 'accepted' | 'rejected';
  errors: string[];
}

async function appendAudit(
  projectId: string,
  netsRunId: string,
  entry: Omit<AuditEntry, 'ts' | 'actor'>,
): Promise<void> {
  const file = path.join(
    process.cwd(),
    'data',
    'pcb-flux',
    projectId,
    `audit-nets-${netsRunId}.json`,
  );
  let entries: AuditEntry[] = [];
  try {
    const parsed = JSON.parse(await fs.readFile(file, 'utf8')) as AuditEntry[];
    if (Array.isArray(parsed)) entries = parsed;
  } catch {
    entries = [];
  }
  entries.push({ ts: new Date().toISOString(), actor: 'admin', ...entry });
  await fs.writeFile(file, JSON.stringify(entries, null, 2), 'utf8');
}

/**
 * Phase B - corrige UN SEUL net avec isolation stricte :
 * ensureBoardFresh -> net cible -> prompt cible -> LLM unique -> parsing strict
 * -> non-regression (validateNetlist strict sur l'ensemble) -> ecriture atomique.
 * Toute erreur laisse le fichier inchange (rollback implicite : jamais ecrit).
 */
export async function POST(req: Request) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }

  let autoAdjustment: AutoAdjustment = null; // C-bis : rempli sur blocage spatial uniquement.

  const body = (await req.json().catch(() => null)) as {
    projectId?: string;
    netsRunId?: string;
    targetNetName?: string;
  } | null;
  const projectId = typeof body?.projectId === 'string' ? body.projectId.trim() : '';
  const netsRunId = typeof body?.netsRunId === 'string' ? body.netsRunId.trim() : '';
  const targetNetName = typeof body?.targetNetName === 'string' ? body.targetNetName.trim() : '';
  if (!projectId || !netsRunId || !targetNetName || !/^[a-zA-Z0-9_-]+$/.test(netsRunId)) {
    return NextResponse.json(
      { ok: false, error: 'projectId, netsRunId (alphanumerique) et targetNetName requis' },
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

  // Phase A : plateau frais avant tout jugement.
  const freshness = ensureBoardFresh(
    process.env.PARTIVA_KICAD_BOARD?.trim() || project.kicadFilePath || null,
  );
  if (!freshness.ok) {
    return NextResponse.json(
      { ok: false, stage: 'board-freshness', error: freshness.reason ?? 'Plateau indisponible' },
      { status: 409 },
    );
  }

  const run = await readNetsRun(projectId, netsRunId);
  if (!run) {
    return NextResponse.json({ ok: false, error: 'Generation de nets introuvable' }, { status: 404 });
  }
  const index = run.nets.findIndex((n) => n.name.toUpperCase() === targetNetName.toUpperCase());
  if (index < 0) {
    return NextResponse.json({ ok: false, error: `Net ${targetNetName} introuvable` }, { status: 404 });
  }
  const target = run.nets[index]!;
  if (target.status === 'validated') {
    return NextResponse.json(
      { ok: false, error: 'Net déjà validé : repassez-le en pending avant correction' },
      { status: 409 },
    );
  }

  const components: NetlistComponent[] = await prisma.pcbComponent.findMany({
    where: { projectId },
    select: { reference: true, name: true, footprint: true },
  });

  let ragHits: Array<{
    collection: string;
    title: string;
    section: string;
    score: number;
    content: string;
  }> = [];
  try {
    const hits = await searchRag('rag_spec', `${target.name} net clearance routing`, 5);
    ragHits = hits.map((h) => ({
      collection: h.document.collection,
      title: h.document.title,
      section: h.chunk.section,
      score: h.score,
      content: h.chunk.content,
    }));
  } catch {
    ragHits = [];
  }

  const prompt = buildSingleNetCorrectionPrompt({
    net: { name: target.name, pins: target.pins },
    components,
    ragHits,
    validationError:
      run.validation && run.validation.ok === false
        ? 'La validation stricte a signalé des erreurs sur cette génération de nets.'
        : undefined,
  });

  let corrected;
  try {
    const llm = await callLlmWithRotation([{ role: 'user', content: prompt }], {
      maxTokens: 1024,
      temperature: 0,
    });
    corrected = parseSingleNetCorrection(llm.content);
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await appendAudit(projectId, netsRunId, {
      targetNetName,
      from: target.pins,
      to: [],
      regression: false,
      decision: 'rejected',
      errors: [message],
    });
    return NextResponse.json(
      { ok: false, reason: `LLM/parsing: ${message}`, errors: [message], autoAdjustment },
      { status: 422 },
    );
  }

  if (corrected.net.name.toUpperCase() !== target.name.toUpperCase()) {
    const message = `Le net corrige (${corrected.net.name}) ne correspond pas au net cible (${target.name})`;
    await appendAudit(projectId, netsRunId, {
      targetNetName,
      from: target.pins,
      to: corrected.net.pins,
      regression: false,
      decision: 'rejected',
      errors: [message],
    });
    return NextResponse.json({ ok: false, reason: message, errors: [message], autoAdjustment }, { status: 422 });
  }

  // Non-regression : l'ensemble des nets (valides + corrige) doit rester conforme.
  const netsWithCorrection = run.nets.map((n, i) =>
    i === index ? { name: corrected.net.name, pins: corrected.net.pins } : { name: n.name, pins: n.pins },
  );
  const before = validateNetlist(
    components,
    run.nets.map((n) => ({ name: n.name, pins: n.pins })),
    { strict: true },
  );
  const after = validateNetlist(components, netsWithCorrection, { strict: true });
  const beforeKeys = new Set(before.errors.map((e) => `${e.code}|${e.message}`));
  const newErrors = after.errors.filter((e) => !beforeKeys.has(`${e.code}|${e.message}`));
  if (newErrors.length > 0) {
    const message = `Régression détectée : ${newErrors.map((e) => e.message).join('; ')}`;
    const errorMessages = newErrors.map((e) => e.message);

    // C-bis : sur blocage spatial, proposer un micro-deplacement (jamais applique ici).
    if (isSpatialBlock(errorMessages)) {
      const adopted = await getAdoptedFlux(projectId);
      if (adopted) {
        const involvedRefs = Array.from(
          new Set(target.pins.map((p) => p.split('.')[0]?.toUpperCase() ?? '').filter(Boolean)),
        );
        const netsForEval = run.nets.map((n) => ({ name: n.name, pins: n.pins }));
        let best: {
          componentRef: string;
          from: { x: number; y: number };
          to: { x: number; y: number };
          score: number;
        } | null = null;
        for (const ref of involvedRefs) {
          const current = adopted.components.find((c) => c.ref.toUpperCase() === ref);
          if (!current) continue;
          const candidate = findBestAutoAdjustCandidate({
            componentRef: current.ref,
            components: adopted.components.map((c) => ({
              ref: c.ref,
              xMm: c.xMm,
              yMm: c.yMm,
              rotationDeg: c.rotationDeg,
            })),
            adopted,
            nets: netsForEval,
          });
          if (candidate && (!best || candidate.score > best.score)) {
            best = {
              componentRef: current.ref,
              from: { x: current.xMm, y: current.yMm },
              to: candidate.position,
              score: candidate.score,
            };
          }
        }
        if (best) {
          const enabled = isAutoAdjustEnabled();
          autoAdjustment = {
            componentRef: best.componentRef,
            from: best.from,
            to: best.to,
            score: best.score,
            reason: `blocage spatial sur le net ${target.name}`,
            applied: enabled,
          };
          await appendMoveAudit(projectId, netsRunId, {
            componentRef: best.componentRef,
            from: best.from,
            to: best.to,
            mode: 'auto-adjust',
            score: best.score,
            decision: 'validated',
            appliedBy: 'mgf-auto',
            applied: enabled,
          });
        }
      }
    }

    await appendAudit(projectId, netsRunId, {
      targetNetName,
      from: target.pins,
      to: corrected.net.pins,
      regression: true,
      decision: 'rejected',
      errors: errorMessages,
    });
    return NextResponse.json(
      {
        ok: false,
        reason: message,
        regression: true,
        errors: errorMessages,
        autoAdjustment,
        autoAdjustPending: autoAdjustment?.applied === true,
      },
      { status: 422 },
    );
  }

  // Ecriture atomique (temp + rename) : le fichier n'est jamais corrompu.
  const updated = {
    ...run,
    nets: run.nets.map((n, i) =>
      i === index
        ? {
            ...n,
            pins: corrected.net.pins,
            status: 'pending' as const,
            corrections: [
              ...(n.corrections ?? []),
              {
                from: n.pins,
                to: corrected.net.pins,
                rationale: corrected.rationale,
                timestamp: new Date().toISOString(),
                decision: 'pending',
              },
            ],
          }
        : n,
    ),
  };
  await writeNetsRun(projectId, updated);
  await appendAudit(projectId, netsRunId, {
    targetNetName,
    from: target.pins,
    to: corrected.net.pins,
    regression: false,
    decision: 'accepted',
    errors: [],
  });

  console.info('[MGF][CORRECT-NET]', {
    projectId,
    netsRunId,
    net: target.name,
    from: target.pins.length,
    to: corrected.net.pins.length,
  });
  return NextResponse.json({
    ok: true,
    net: updated.nets[index],
    regression: false,
    validation: { ok: after.ok, errors: after.errors },
    runId: netsRunId,
    rationale: corrected.rationale,
    autoAdjustment,
  });
}
