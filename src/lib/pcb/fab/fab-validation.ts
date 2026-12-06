import { promises as fs } from 'node:fs';
import type { FabVerdict, Gerber1 } from './types';
import { getGerber, storeGerber } from './fab-store';

export async function validateFab(projectId: string) {
  const gerber = await getGerber(projectId);
  if (!gerber) throw new Error('GERBER1 introuvable pour ce projet');

  const checklist: Array<{ id: string; label: string; level: 'obligatoire' | 'contextuel' | 'optionnel'; ok: boolean; detail: string }> = [];
  const hasGerberZip = gerber.files.some((f) => f.kind === 'gerber' && f.name.endsWith('.zip'));
  const hasBom = gerber.files.some((f) => f.kind === 'bom') && gerber.bom.items.length > 0;
  const hasCpl = gerber.files.some((f) => f.kind === 'cpl') && gerber.cpl.items.length > 0;
  const hasDrc = gerber.files.some((f) => f.kind === 'drc');
  const drcFails = gerber.drc.checks.filter((c) => c.status === 'fail');

  let zipExists = false;
  if (gerber.artifact.zipPath) {
    try { await fs.access(gerber.artifact.zipPath); zipExists = true; } catch { zipExists = false; }
  }

  checklist.push({ id: 'FAB-V-001', label: 'Archive Gerber générée', level: 'obligatoire', ok: hasGerberZip && zipExists, detail: hasGerberZip ? (zipExists ? `ZIP présent (${gerber.artifact.fileName || 'gerber'})` : 'ZIP référencé mais fichier absent') : 'Aucune archive Gerber.' });
  checklist.push({ id: 'FAB-V-002', label: 'BOM complète (>=1 ligne)', level: 'obligatoire', ok: hasBom, detail: `${gerber.bom.items.length} ligne(s) BOM.` });
  checklist.push({ id: 'FAB-V-003', label: 'Pick-and-Place (CPL) présent', level: 'obligatoire', ok: hasCpl, detail: `${gerber.cpl.items.length} ligne(s) CPL.` });
  checklist.push({ id: 'FAB-V-004', label: 'Rapport DRC présent', level: 'obligatoire', ok: hasDrc, detail: hasDrc ? 'Rapport DRC présent.' : 'Rapport DRC manquant.' });
  checklist.push({ id: 'FAB-V-005', label: 'Aucun échec DRC fabricant', level: 'obligatoire', ok: drcFails.length === 0, detail: drcFails.length ? drcFails.map((c) => c.id).join(', ') : 'Aucun échec.' });
  checklist.push({ id: 'FAB-V-006', label: 'Routage exécuté', level: 'contextuel', ok: gerber.routing.status === 'ok', detail: `${gerber.routing.status}: ${gerber.routing.detail}` });
  checklist.push({ id: 'FAB-V-007', label: 'Citations RAG fabricant/routage', level: 'optionnel', ok: gerber.ragCitations.length > 0, detail: `${gerber.ragCitations.length} citation(s).` });

  const blockers = checklist.filter((c) => c.level === 'obligatoire' && !c.ok).map((c) => `${c.id} ${c.label}: ${c.detail}`);
  const verdict: FabVerdict = blockers.length === 0 ? 'VERT' : 'ROUGE';
  const validation = { verdict, checkedAt: new Date().toISOString(), checklist, blockers };
  await storeGerber({ ...gerber, status: verdict === 'VERT' ? 'validated' : 'rejected', validation });
  return validation;
}
