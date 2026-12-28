import { NextResponse } from 'next/server';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { requireAdmin } from '@/lib/auth-admin';
import { getAdoptedFlux } from '@/lib/pcb/adopted-flux';
import { getDesign } from '@/lib/pcb/design/design-store';
import { getPlacementState } from '@/lib/pcb/placement-state';
import { synthesizeAdopted } from '@/lib/pcb/place-component';
import { generateNetsForComponents } from '@/lib/pcb/nets-generation';
import {
  validateNetlist,
  validateNetlistCompleteness,
  type NetlistComponent,
} from '@/lib/pcb/netlist-validation';
import { getFootprintPadNumbers } from '@/lib/pcb/kicad-footprints';
import { searchRag } from '@/lib/rag/store';
import { persistPlacementGraph } from '@/lib/net/graph-store';

export const runtime = 'nodejs';
export const maxDuration = 300;

/** Dernière generation de nets persistee (restauration apres rafraichissement). */
export async function GET(req: Request) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }
  const { searchParams } = new URL(req.url);
  const projectId = (searchParams.get('projectId') ?? '').trim();
  if (!projectId) {
    return NextResponse.json({ ok: false, error: 'projectId requis' }, { status: 400 });
  }
  const dir = path.join(process.cwd(), 'data', 'pcb-flux', projectId);
  let files: string[] = [];
  try {
    files = (await fs.readdir(dir))
      .filter((f) => f.startsWith('nets-') && f.endsWith('.json') && !f.includes('.tmp-'))
      .sort();
  } catch {
    files = [];
  }
  const latest = files[files.length - 1];
  if (!latest) return NextResponse.json({ ok: true, run: null });
  try {
    const run = JSON.parse(await fs.readFile(path.join(dir, latest), 'utf8')) as unknown;
    return NextResponse.json({ ok: true, run });
  } catch {
    return NextResponse.json({ ok: false, error: 'Generation de nets illisible' }, { status: 400 });
  }
}

/**
 * P2.4 - generation netlist PURE depuis le flux adopte :
 * aucune ecriture PcbNet, aucune assignation board (apply-nets s'en charge).
 * Validation stricte ; arbitrage multi-IA uniquement si validation en echec.
 */
export async function POST(req: Request) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }

  const body = (await req.json().catch(() => null)) as {
    projectId?: string;
    adoptedRunId?: string;
  } | null;
  const projectId = typeof body?.projectId === 'string' ? body.projectId.trim() : '';
  if (!projectId) {
    return NextResponse.json({ ok: false, error: 'projectId requis' }, { status: 400 });
  }

  const placementState = await getPlacementState(projectId).catch(() => null);
  const design = await getDesign(projectId).catch(() => null);
  let adopted = await getAdoptedFlux(projectId);
  if (!adopted && placementState && design) {
    adopted = synthesizeAdopted(placementState, design);
  }
  if (!adopted) {
    return NextResponse.json({ ok: false, error: 'Aucun flux adopté' }, { status: 404 });
  }

  const components: NetlistComponent[] = adopted.components.map((c) => ({
    reference: c.ref,
    name: c.name,
    footprint: c.footprint ?? null,
  }));

  let ragContext = '';
  try {
    const hits = await searchRag('rag_spec', 'routing nets clearance grouping power ground', 5);
    ragContext = hits
      .map((h) => `- ${h.document.title} (${h.chunk.section}): ${h.chunk.content.slice(0, 200)}`)
      .join('\n');
  } catch {
    ragContext = '';
  }

  let generation;
  try {
    generation = await generateNetsForComponents(components, {
      source: 'adopted-flux',
      persistPcbNet: false,
      assignBoard: false,
      projectId,
      ragContext,
    });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : 'Generation impossible' },
      { status: 502 },
    );
  }

  // R1 - gate de completude : chaque broche reelle doit etre couverte par un seul net.
  const padsByRef = new Map<string, string[]>();
  for (const c of components) {
    const fp = String(c.footprint ?? '');
    const [lib, name] = fp.includes(':') ? fp.split(':', 2) : ['', fp];
    padsByRef.set(c.reference, getFootprintPadNumbers(lib ?? '', name ?? ''));
  }
  let finalNets = generation.nets;
  let completeness = validateNetlistCompleteness(finalNets, padsByRef);
  if (completeness.length > 0) {
    // Fallback déterministe: netlist du design (source de vérité du flux) quand LLM/mock est incomplet.
    const designNets = design?.netlist?.nets ?? [];
    if (designNets.length > 0) {
      const alias: Record<string, string> = {
        A: '2',
        K: '1',
        ANODE: '2',
        CATHODE: '1',
        PLUS: '1',
        MINUS: '2',
        '+': '1',
        '-': '2',
      };
      const normalized = designNets
        .map((n) => {
          const pins = (n.pins ?? []).map((p) => {
            const [ref, ...rest] = String(p).split('.');
            const rawPin = rest.join('.').trim();
            if (!ref || !rawPin) return String(p).trim();
            const pads = padsByRef.get(ref) ?? [];
            if (pads.includes(rawPin)) return `${ref}.${rawPin}`;
            const upper = rawPin.toUpperCase();
            if (pads.includes(upper)) return `${ref}.${upper}`;
            const mapped = alias[upper];
            if (mapped && pads.includes(mapped)) return `${ref}.${mapped}`;
            if (pads.length === 1) return `${ref}.${pads[0]}`;
            return `${ref}.${rawPin}`;
          });
          return { name: n.name, pins: Array.from(new Set(pins)) };
        })
        .filter((n) => n.name && n.pins.length >= 2);

      // Fusionne les nets qui partagent une broche (evite PIN_MULTI_NET sur netlist design imparfaite).
      const merged: Array<{ name: string; pins: string[] }> = [];
      for (const net of normalized) {
        const hit = merged.find((m) => m.pins.some((p) => net.pins.includes(p)));
        if (hit) {
          hit.pins = Array.from(new Set([...hit.pins, ...net.pins]));
        } else {
          merged.push({ name: net.name, pins: [...net.pins] });
        }
      }

      const designCompleteness = validateNetlistCompleteness(merged, padsByRef);
      if (designCompleteness.length === 0) {
        finalNets = merged.map((n) => ({
          name: n.name,
          pins: n.pins,
          source: 'design' as const,
          status: 'accepted' as const,
        }));
        completeness = [];
      }
    }
  }
  if (completeness.length > 0) {
    return NextResponse.json(
      {
        ok: false,
        error: 'Netlist incomplete (broches orphelines ou multi-net)',
        stage: 'completeness',
        errors: completeness,
        nets: finalNets,
      },
      { status: 422 },
    );
  }

  const validation = validateNetlist(components, finalNets, { strict: true });
  if (!validation.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: 'Netlist invalide (validation stricte)',
        stage: 'validation',
        errors: validation.errors,
        warnings: validation.warnings,
        nets: finalNets,
      },
      { status: 422 },
    );
  }

  const runId = `nets-${Date.now()}-${randomUUID().slice(0, 8)}`;
  const dir = path.join(process.cwd(), 'data', 'pcb-flux', projectId);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(
    path.join(dir, `${runId}.json`),
    JSON.stringify(
      {
        runId,
        projectId,
        createdAt: new Date().toISOString(),
        adoptedRunId: adopted.runId,
        nets: finalNets,
        validation: { ok: validation.ok, errors: validation.errors, warnings: validation.warnings },
      },
      null,
      2,
    ),
    'utf8',
  );

  await persistPlacementGraph(projectId);

  console.info('[MGF][GENERATE-NETS]', { projectId, runId, count: finalNets.length });
  return NextResponse.json({
    ok: true,
    runId,
    nets: finalNets,
    validation: { ok: validation.ok, errors: validation.errors, warnings: validation.warnings },
  });
}
