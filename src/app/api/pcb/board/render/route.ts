import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth-admin';
import { normalizeBoardPath } from '@/lib/pcb/kicad-path';
import { parseKicadPcb } from '@/lib/pcb/kicad-file-reader';
import { getPlacementState } from '@/lib/pcb/placement-state';
import {
  applyPlacementState,
  chooseRenderFrame,
  shouldUsePlacementState,
} from '@/lib/pcb/board-render-state';

export const runtime = 'nodejs';

function workRoot(): string {
  const override = process.env.PARTIVA_DATA_DIR?.trim();
  if (override) return override;
  const appdata = process.env.APPDATA;
  if (appdata) return path.join(appdata, 'PartIVA');
  return path.join(process.cwd(), 'data');
}

function design1BoardCandidates(projectId: string): string[] {
  const safeId = projectId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const roots = Array.from(new Set([workRoot(), path.join(process.cwd(), 'data')]));
  const candidates: string[] = [];
  for (const root of roots) {
    const candidate = path.join(root, 'pcb-boards', safeId, `${safeId}.kicad_pcb`);
    if (!candidates.includes(candidate)) candidates.push(candidate);
  }
  return candidates;
}

export async function GET(req: Request) {
  try {
    await requireAdmin();
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Unauthorized';
    return NextResponse.json({ error: msg }, { status: msg === 'Forbidden' ? 403 : 401 });
  }

  const { searchParams } = new URL(req.url);
  const projectId = (searchParams.get('projectId') ?? '').trim();
  const proposalRunId = (searchParams.get('proposal') ?? '').trim();
  if (!projectId) {
    return NextResponse.json({ error: 'projectId requis' }, { status: 400 });
  }

  const project = await prisma.pcbProject.findUnique({
    where: { id: projectId },
    select: { id: true, kicadFilePath: true },
  });
  if (!project) {
    return NextResponse.json({ error: 'Projet introuvable' }, { status: 404 });
  }

  const boardPath = process.env.PARTIVA_KICAD_BOARD?.trim() || project.kicadFilePath;
  let abs: string | null = null;
  if (boardPath) {
    const normalized = normalizeBoardPath(boardPath);
    abs = path.isAbsolute(normalized) ? normalized : path.join(process.cwd(), normalized);
  }
  // Fallback board DESIGN1 : si aucun fichier KiCad n'est résolu (ex. projet dont
  // kicadFilePath est null alors qu'un board DESIGN1 a été généré en conception),
  // retomber sur le plateau généré (`data/pcb-boards/{projectId}/{projectId}.kicad_pcb`).
  if (!abs) {
    for (const fallbackAbs of design1BoardCandidates(projectId)) {
      if (existsSync(fallbackAbs)) {
        console.info('[PCB:BOARD] fallback design1 board', { projectId });
        abs = fallbackAbs;
        break;
      }
    }
  }
  if (!abs) {
    return NextResponse.json({ error: 'Projet sans fichier KiCad' }, { status: 400 });
  }

  if (!existsSync(abs)) {
    return NextResponse.json({ error: `Fichier KiCad introuvable : ${abs}` }, { status: 400 });
  }

  // Le fichier KiCad stocke souvent l'empreinte sans bibliothèque (`DIP-8_W7.62mm`).
  // La BDD conserve le couple `Lib:Empreinte` : on le réexpose pour que le drag-drop
  // puisse construire un payload `/api/pcb/place/batch` valide (libName requis).
  const [dbComponents, dbNets] = await Promise.all([
    prisma.pcbComponent.findMany({
      where: { projectId },
      select: {
        reference: true,
        name: true,
        footprint: true,
        status: true,
        catalogId: true,
        positionX: true,
        positionY: true,
        rotation: true,
      },
    }),
    prisma.pcbNet.findMany({
      where: { projectId },
      select: { name: true, pins: true },
    }),
  ]);
  const libByReference = new Map<string, string>();
  for (const c of dbComponents) {
    const fp = c.footprint?.trim();
    if (!fp || !fp.includes(':')) continue;
    const [lib] = fp.split(':', 2);
    if (lib) libByReference.set(c.reference, lib.replace(/\.pretty$/i, ''));
  }
  // E3.2 : statut par composant réexposé au canvas (E3.3 le colorera).
  const statusByReference = new Map<string, string>();
  for (const c of dbComponents) statusByReference.set(c.reference, c.status);
  // E4.1 : stock par catalogue (dernier ComponentPrice par catalogId).
  const catalogIds = dbComponents
    .map((c) => c.catalogId)
    .filter((v): v is string => Boolean(v));
  const priceRows =
    catalogIds.length > 0
      ? await prisma.componentPrice.findMany({
          where: { catalogId: { in: catalogIds } },
          orderBy: { updatedAt: 'desc' },
          select: { catalogId: true, stock: true },
        })
      : [];
  const stockByCatalogId = new Map<string, number>();
  for (const p of priceRows) {
    if (!stockByCatalogId.has(p.catalogId)) stockByCatalogId.set(p.catalogId, p.stock);
  }
  const catalogByReference = new Map<string, string | null>();
  for (const c of dbComponents) catalogByReference.set(c.reference, c.catalogId);

  try {
    const parsed = parseKicadPcb(readFileSync(abs, 'utf8'));
    // Fallback stock : composant sans catalogId → appariement par nom exact
    // sur le catalogue local (ComponentCatalog → dernier ComponentPrice.stock).
    const stockByName = new Map<string, number>();
    try {
      const normalize = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, '');
      const names = Array.from(
        new Set(parsed.components.map((c) => (c.value ?? '').trim()).filter(Boolean)),
      );
      if (names.length > 0) {
        const catalogs = await prisma.componentCatalog.findMany({
          where: { name: { in: names } },
          select: {
            name: true,
            prices: { orderBy: { updatedAt: 'desc' }, take: 1, select: { stock: true } },
          },
        });
        for (const cat of catalogs) {
          stockByName.set(normalize(cat.name), cat.prices[0]?.stock ?? 0);
        }
      }
    } catch {
      // best-effort : le stock reste inconnu si la résolution échoue
    }
    const stockFor = (reference: string, value?: string): number | null => {
      const catalogId = catalogByReference.get(reference);
      if (catalogId) return stockByCatalogId.get(catalogId) ?? null;
      const normalize = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, '');
      const key = normalize(String(value ?? ''));
      if (!key) return null;
      const exact = stockByName.get(key);
      if (exact !== undefined) return exact;
      // Appariement souple : un seul candidat par inclusion, sinon on s'abstient.
      const candidates = Array.from(stockByName.entries()).filter(
        ([k]) => k && (k.includes(key) || key.includes(k)),
      );
      return candidates.length === 1 ? (candidates[0]?.[1] ?? null) : null;
    };
    // Coordonnees BDD historiquement mixtes (relatives au plateau issues du
    // flux sourcing, ou absolues). On normalise en absolu puis on clampe dans
    // les limites Edge.Cuts pour que le composant reste visible.
    const bx = parsed.origin?.x ?? 0;
    const by = parsed.origin?.y ?? 0;
    const bw = parsed.dimensions?.width ?? 0;
    const bh = parsed.dimensions?.height ?? 0;
    const inside = (x: number, y: number) =>
      bw <= 0 || bh <= 0 ? true : x >= bx && x <= bx + bw && y >= by && y <= by + bh;
    const normalizePosition = (x: number, y: number) => {
      let nx = x;
      let ny = y;
      if (!inside(nx, ny) && inside(nx + bx, ny + by)) {
        nx += bx;
        ny += by;
      }
      if (!inside(nx, ny)) {
        nx = Math.min(Math.max(nx, bx + 5), bx + bw - 5);
        ny = Math.min(Math.max(ny, by + 5), by + bh - 5);
      }
      return { x: nx, y: ny };
    };

    // Proposition MGF (meilleur emplacement juge valide) : composantes seules,
    // marqueur pointille, jamais ecrite sur le plateau.
    const proposalComponents: Array<{
      reference: string; value: string; x: number; y: number; rotation: number; layer: string;
      footprint: string; libName: string; status: string; stock: number | null; catalogId: null;
      pads: never[]; graphics: Array<{ type: 'rect'; layer: string; x1: number; y1: number; x2: number; y2: number; width: number }>;
    }> = [];
    // Une proposition MGF est exprimee dans l'espace du circuit reel (DESIGN1,
    // 70 x 55, origine 0). Le plateau de travail Tauri (copie 292 x 120) ne doit
    // pas servir de cadre : sinon les composants proposes sont hors ecran.
    let proposalBoard: { originX: number; originY: number; widthMm: number; heightMm: number } | null = null;
    if (proposalRunId && /^[a-zA-Z0-9_-]+$/.test(proposalRunId)) {
      try {
        const file = path.join(process.cwd(), 'data', 'pcb-flux', projectId, `${proposalRunId}.json`);
        if (existsSync(file)) {
          const run = JSON.parse(readFileSync(file, 'utf8')) as {
            placement?: {
              board?: { originX?: number; originY?: number; widthMm: number; heightMm: number };
              components?: Array<{ ref: string; xMm: number; yMm: number; rotationDeg: number }>;
            };
          };
          const b = run.placement?.board;
          if (b && b.widthMm > 0 && b.heightMm > 0) {
            proposalBoard = {
              originX: b.originX ?? 0,
              originY: b.originY ?? 0,
              widthMm: b.widthMm,
              heightMm: b.heightMm,
            };
          }
          for (const c of run.placement?.components ?? []) {
            proposalComponents.push({
              reference: c.ref,
              value: 'MGF',
              x: c.xMm,
              y: c.yMm,
              rotation: c.rotationDeg,
              layer: 'F.Cu',
              footprint: '',
              libName: '',
              status: 'proposed',
              stock: null,
              catalogId: null,
              pads: [],
              graphics: [{ type: 'rect', layer: 'F.SilkS', x1: -3, y1: -2, x2: 3, y2: 2, width: 0.2 }],
            });
          }
        }
      } catch {
        // proposition illisible : ignoree, le plateau reste inchange
      }
    }

    // Etat de placement (etape C) : lu apres une proposition explicite
    // uniquement. Le canvas doit afficher les positions choisies, pas la BDD.
    const placementState = shouldUsePlacementState(proposalComponents.length)
      ? await getPlacementState(projectId).catch(() => null)
      : null;

    // Fusion par reference : la proposition MGF met a jour la position d'un
    // composant existant au lieu de le dupliquer sur le plateau.
    type CanvasComponent = {
      reference: string;
      value: string;
      x: number;
      y: number;
      rotation: number;
      layer: string;
      footprint: string;
      libName: string;
      status: string;
      stock: number | null;
      catalogId: string | null;
      pads: unknown[];
      graphics: unknown[];
    };
    const mergedComponents = new Map<string, CanvasComponent>();
    for (const c of parsed.components) {
      mergedComponents.set(c.reference.toUpperCase(), {
        reference: c.reference,
        value: c.value ?? '',
        x: c.x,
        y: c.y,
        rotation: c.rotation,
        layer: c.layer,
        footprint: c.library ? `${c.library}:${c.name}` : c.name,
        libName: libByReference.get(c.reference) ?? c.library ?? '',
        status: statusByReference.get(c.reference) ?? 'proposed',
        stock: stockFor(c.reference, c.value),
        catalogId: catalogByReference.get(c.reference) ?? null,
        pads: c.pads ?? [],
        graphics: c.graphics ?? [],
      });
    }
    for (const c of dbComponents) {
      if (c.status !== 'validated' || c.positionX === null || c.positionY === null) continue;
      const key = c.reference.toUpperCase();
      if (mergedComponents.has(key)) continue;
      const pos = normalizePosition(c.positionX, c.positionY);
      mergedComponents.set(key, {
        reference: c.reference,
        value: c.name,
        x: pos.x,
        y: pos.y,
        rotation: c.rotation ?? 0,
        layer: 'F.Cu',
        footprint: c.footprint ?? '',
        libName: libByReference.get(c.reference) ?? '',
        status: c.status,
        stock: stockFor(c.reference, c.name),
        catalogId: c.catalogId,
        pads: [],
        graphics: [
          { type: 'rect', layer: 'F.SilkS', x1: -2.5, y1: -1.5, x2: 2.5, y2: 1.5, width: 0.15 },
        ],
      });
    }
    for (const p of proposalComponents) {
      const key = p.reference.toUpperCase();
      const existing = mergedComponents.get(key);
      mergedComponents.set(
        key,
        existing ? { ...existing, x: p.x, y: p.y, rotation: p.rotation } : p,
      );
    }

    let merged = Array.from(mergedComponents.values());
    if (placementState) {
      merged = applyPlacementState(merged, placementState);
      const known = new Set(merged.map((c) => c.reference.toUpperCase()));
      for (const c of placementState.components) {
        if (known.has(c.ref.toUpperCase())) continue;
        merged.push({
          reference: c.ref,
          value: c.ref,
          x: c.x,
          y: c.y,
          rotation: c.rotation,
          layer: 'F.Cu',
          footprint: '',
          libName: '',
          status: c.status,
          stock: null,
          catalogId: null,
          pads: [],
          graphics: [],
        });
      }
    }

    const frame = chooseRenderFrame(proposalBoard, placementState?.board ?? null);
    const effectiveNets =
      dbNets.length > 0
        ? dbNets.map((n) => ({
            name: n.name,
            pins: Array.isArray(n.pins) ? (n.pins as string[]) : [],
          }))
        : (parsed.nets ?? []);

    return NextResponse.json(
      {
        ok: true,
        // Le plateau peut être réécrit par KiCad ou par le backend entre deux
        // rendus : jamais de cache HTTP sur cette lecture.
        board: {
          origin: frame ? frame.origin : parsed.origin,
          // Champs plats pour la vue 3D (l'origine KiCad est souvent 100,100).
          originX: frame ? frame.originX : (parsed.origin?.x ?? 0),
          originY: frame ? frame.originY : (parsed.origin?.y ?? 0),
          dimensions: frame ? frame.dimensions : parsed.dimensions,
          // Le cadre et le cuivre appartiennent a l'ancien plateau (292 x 120) :
          // en mode proposition on affiche le circuit reel et ses composants seuls.
          edges: frame ? frame.edges : (parsed.edges ?? []),
          tracks: frame ? frame.tracks : (parsed.tracks ?? []),
          vias: frame ? frame.vias : (parsed.vias ?? []),
          zones: frame ? frame.zones : (parsed.zones ?? []),
        },
        components: merged,
        nets: effectiveNets,
      },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } },
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Erreur lecture board';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
