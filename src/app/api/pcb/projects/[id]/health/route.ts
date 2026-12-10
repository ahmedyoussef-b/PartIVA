import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth-admin';
import { prisma } from '@/lib/prisma';
import { computeWizardState } from '@/lib/pcb/wizard-state';
import { normalizeBoardPath } from '@/lib/pcb/kicad-path';
import { parseKicadPcb } from '@/lib/pcb/kicad-file-reader';
import { getDesign } from '@/lib/pcb/design/design-store';
import { diffBoardVsDesign } from '@/lib/pcb/board-design-diff';

export const runtime = 'nodejs';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }
  const { id } = await params;

  // Source de vérité unique : BDD + plateau, partagée avec la page et le polling.
  const wizard = await computeWizardState(id);
  if (!wizard) return NextResponse.json({ error: 'Projet introuvable' }, { status: 404 });

  // Dernière tentative seulement : jamais l'historique complet de routage.
  const [attempts, lastAttempts] = await Promise.all([
    prisma.pcbRoutingAttempt.count({ where: { projectId: id } }),
    prisma.pcbRoutingAttempt.findMany({
      where: { projectId: id },
      orderBy: { createdAt: 'desc' },
      take: 1,
      select: { tracks: true, violations: true },
    }),
  ]);
  const lastAttempt = lastAttempts[0];
  const lastTracks = lastAttempt?.tracks ?? null;
  const lastViolations = lastAttempt?.violations ?? null;

  // Comparaison DESIGN1 ↔ board via la vraie fonction de diff (aucun ré-implémentation).
  let design1Status: 'synced' | 'desynced' | 'absent' = 'absent';
  try {
    const design = await getDesign(id);
    if (design && wizard.inDb && wizard.onDisk) {
      const normalized = normalizeBoardPath(wizard.kicadFilePath!);
      const abs = path.isAbsolute(normalized) ? normalized : path.join(process.cwd(), normalized);
      if (existsSync(abs)) {
        const parsed = parseKicadPcb(readFileSync(abs, 'utf8'));
        const diff = diffBoardVsDesign(design, {
          components: parsed.components.map((component) => ({
            reference: component.reference,
            value: component.value,
            // DESIGN1 stocke le footprint au format "Library:Name" (ex. "Resistor_THT:R_Axial_...").
            // On reconstruit le même format pour que diffBoardVsDesign compare des valeurs comparables.
            footprint: component.library ? `${component.library}:${component.name}` : component.name,
            libName: component.library,
          })),
        });
        design1Status =
          diff.missing.length + diff.extra.length + diff.mismatches.length === 0
            ? 'synced'
            : 'desynced';
      }
    }
  } catch (e) {
    console.warn('[PCB:HEALTH] Comparaison DESIGN1 indisponible', e);
    design1Status = 'absent';
  }

  const boardStatus =
    !wizard.inDb && !wizard.onDisk
      ? 'absent'
      : wizard.inDb && !wizard.onDisk
        ? 'missing_on_disk'
        : wizard.inDb && wizard.onDisk
          ? 'loaded'
          : 'db_only';
  const drcStatus =
    wizard.drcViolations === 0 && wizard.compliant
      ? 'ok'
      : wizard.drcViolations > 0
        ? 'errors'
        : 'warnings';
  const routingStatus =
    attempts === 0
      ? 'pending'
      : lastTracks !== null && lastTracks > 0 && lastViolations === 0
        ? 'ok'
        : 'warnings';

  return NextResponse.json({
    ok: true,
    board: {
      inDb: wizard.inDb,
      onDisk: wizard.onDisk,
      footprints: wizard.footprints,
      tracks: wizard.tracks,
      status: boardStatus,
    },
    drc: {
      violations: wizard.drcViolations,
      compliant: wizard.compliant,
      status: drcStatus,
    },
    routing: {
      attempts,
      lastTracks,
      lastViolations,
      status: routingStatus,
    },
    design1: { status: design1Status },
  });
}
