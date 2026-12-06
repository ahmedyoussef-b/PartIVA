import type { Design1, DesignVerdict } from './types';
import { getDesign, storeDesign } from './design-store';

export interface DesignValidationResult {
  verdict: DesignVerdict;
  checkedAt: string;
  checklist: Array<{
    id: string;
    label: string;
    level: 'obligatoire' | 'contextuel' | 'optionnel';
    ok: boolean;
    detail: string;
  }>;
  blockers: string[];
}

export async function validateDesign(projectId: string): Promise<DesignValidationResult> {
  const design = await getDesign(projectId);
  if (!design) throw new Error('DESIGN1 introuvable pour ce projet');

  const checklist: DesignValidationResult['checklist'] = [];
  const nets = design.netlist.nets;
  const comps = design.netlist.components;
  const refs = new Set(comps.map((c) => c.ref.toUpperCase()));
  const hasGnd = nets.some((n) => n.type === 'ground' || /gnd/i.test(n.name));
  const hasPower = nets.some((n) => n.type === 'power' || /vcc|vdd|5v|3v3|vin/i.test(n.name));
  const orphanPins = nets.flatMap((n) => n.pins.filter((p) => !refs.has(String(String(p).split('.')[0] || '').toUpperCase())));
  const dupRefs = comps.map((c) => c.ref.toUpperCase()).filter((r, i, a) => a.indexOf(r) !== i);
  const placedRefs = new Set(design.placement.components.map((p) => p.ref.toUpperCase()));
  const unplaced = comps.filter((c) => !placedRefs.has(c.ref.toUpperCase()));
  const drcFails = design.drcErc.checks.filter((c) => c.status === 'fail');
  const simFails = design.simulations.filter((s) => s.pass === false);

  checklist.push({ id: 'V-NET-001', label: 'Netlist contient des composants', level: 'obligatoire', ok: comps.length > 0, detail: `${comps.length} composant(s).` });
  checklist.push({ id: 'V-NET-002', label: 'Netlist contient des nets', level: 'obligatoire', ok: nets.length > 0, detail: `${nets.length} net(s).` });
  checklist.push({ id: 'V-NET-003', label: 'Net alimentation présent', level: 'obligatoire', ok: hasPower, detail: hasPower ? 'OK' : 'Aucun net power détecté.' });
  checklist.push({ id: 'V-NET-004', label: 'Net masse présent', level: 'obligatoire', ok: hasGnd, detail: hasGnd ? 'OK' : 'Aucun net GND détecté.' });
  checklist.push({ id: 'V-NET-005', label: 'Pas de références dupliquées', level: 'obligatoire', ok: dupRefs.length === 0, detail: dupRefs.length ? `Doublons: ${Array.from(new Set(dupRefs)).join(', ')}` : 'OK' });
  checklist.push({ id: 'V-NET-006', label: 'Pas de pins orphelines', level: 'contextuel', ok: orphanPins.length === 0, detail: orphanPins.length ? `Pins vers refs inconnues: ${orphanPins.slice(0,8).join(', ')}` : 'OK' });

  checklist.push({ id: 'V-PLC-001', label: 'Tous les composants ont une position', level: 'obligatoire', ok: unplaced.length === 0, detail: unplaced.length ? `Non placés: ${unplaced.map((c)=>c.ref).join(', ')}` : 'OK' });
  checklist.push({ id: 'V-PLC-002', label: 'Placement dans les limites du board', level: 'obligatoire', ok: design.placement.components.every((p) => p.xMm >= 0 && p.yMm >= 0 && p.xMm <= design.placement.board.widthMm && p.yMm <= design.placement.board.heightMm), detail: `Board ${design.placement.board.widthMm}x${design.placement.board.heightMm}mm` });

  checklist.push({ id: 'V-DRC-001', label: 'Aucun échec DRC/ERC bloquant', level: 'obligatoire', ok: drcFails.length === 0, detail: drcFails.length ? drcFails.map((c)=>`${c.id}:${c.label}`).join('; ') : 'OK' });
  checklist.push({ id: 'V-SIM-001', label: 'Simulations clés présentes', level: 'contextuel', ok: design.simulations.length > 0, detail: `${design.simulations.length} simulation(s).` });
  checklist.push({ id: 'V-SIM-002', label: 'Simulations clés non échouées', level: 'contextuel', ok: simFails.length === 0, detail: simFails.length ? `Échecs: ${simFails.map((s)=>s.name).join(', ')}` : 'OK' });
  checklist.push({ id: 'V-RAG-001', label: 'Sources RAG citées', level: 'optionnel', ok: design.ragCitations.length > 0, detail: `${design.ragCitations.length} citation(s).` });

  const blockers = checklist.filter((c) => c.level === 'obligatoire' && !c.ok).map((c) => `${c.id} ${c.label}: ${c.detail}`);
  const verdict: DesignVerdict = blockers.length === 0 ? 'VERT' : 'ROUGE';
  const result: DesignValidationResult = { verdict, checkedAt: new Date().toISOString(), checklist, blockers };

  await storeDesign({
    ...design,
    status: verdict === 'VERT' ? 'validated' : 'rejected',
    validation: result,
  });

  return result;
}
