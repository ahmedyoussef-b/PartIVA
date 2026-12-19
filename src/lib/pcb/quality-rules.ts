import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Design1 } from './design/types';
import type { PlacementState } from './placement-state';

export type QualitySeverity = 'error' | 'warning' | 'info';

export interface QualityRuleResult {
  rule: string;
  ok: boolean;
  severity: QualitySeverity;
  message: string;
  details?: Record<string, unknown>;
  needs_review?: boolean;
}

export interface QualityEvaluation {
  results: QualityRuleResult[];
  globalOk: boolean;
  unknowns: string[];
  metrics?: { hpwlMm?: number | null; cache?: { hit: boolean; key: string } };
}

type Comp = { ref: string; xMm: number; yMm: number; rotationDeg: number; footprint?: string; name?: string; role?: string };
const upper = (v: string) => v.trim().toUpperCase();

function compsFromState(state: PlacementState, design?: Design1): Comp[] {
  const byRef = new Map<string, { footprint?: string; name?: string; role?: string }>();
  for (const c of design?.netlist?.components ?? []) byRef.set(upper(c.ref), { footprint: c.footprint, name: c.name, role: (c as unknown as { role?: string }).role });
  return (state.components ?? []).map((c) => ({ ref: c.ref, xMm: c.x, yMm: c.y, rotationDeg: c.rotation ?? 0, ...(byRef.get(upper(c.ref)) ?? {}) }));
}

function isHeatSource(c: Comp): boolean {
  const s = `${c.ref} ${c.footprint ?? ''} ${c.name ?? ''} ${c.role ?? ''}`.toLowerCase();
  return /regulator|ldo|7805|lm317|dpa?k|to-220|mosfet|heatsink|power/.test(s);
}
function isThermalSensitive(c: Comp): boolean {
  const s = `${c.ref} ${c.footprint ?? ''} ${c.name ?? ''}`.toLowerCase();
  return /crystal|osc|xtal|sensor|ntc|analog/.test(s) || /^u\d+/i.test(c.ref);
}
function isFiducial(c: Comp): boolean {
  const s = `${c.ref} ${c.footprint ?? ''} ${c.name ?? ''}`.toLowerCase();
  return /fiducial|^fid\d*/i.test(c.ref) || /fiducial/.test(s);
}
function isAnalog(c: Comp): boolean { return /analog|opamp|adc|dac|sensor/.test(`${c.name ?? ''} ${c.role ?? ''}`.toLowerCase()); }
function isDigital(c: Comp): boolean { return /^u\d+/i.test(c.ref) || /mcu|cpu|digital|logic|ic/.test(`${c.name ?? ''} ${c.role ?? ''} ${c.footprint ?? ''}`.toLowerCase()); }

/** #5 Regroupement fonctionnel */
export function checkFunctionalGrouping(comps: Comp[], design?: Design1): QualityRuleResult {
  void design;
  const analog = comps.filter(isAnalog);
  const digital = comps.filter(isDigital);
  if (analog.length === 0 || digital.length === 0) {
    return { rule: 'regroupement_fonctionnel', ok: false, severity: 'warning', needs_review: true,
      message: 'Regroupement fonctionnel non prouvable: tags analogique/numérique insuffisants.',
      details: { analogRefs: analog.map(c=>c.ref), digitalRefs: digital.map(c=>c.ref), basis: 'requires functional tags/roles' } };
  }
  // simple overlap check: analog and digital centroids too close (<10mm)
  const centroid = (arr: Comp[]) => ({ x: arr.reduce((s,c)=>s+c.xMm,0)/arr.length, y: arr.reduce((s,c)=>s+c.yMm,0)/arr.length });
  const ca = centroid(analog), cd = centroid(digital);
  const dist = Math.hypot(ca.x-cd.x, ca.y-cd.y);
  const ok = dist >= 10;
  return { rule: 'regroupement_fonctionnel', ok, severity: ok ? 'info' : 'warning', needs_review: false,
    message: ok ? `Regroupement fonctionnel OK (distance centroïdes analogique/numérique ${dist.toFixed(2)} mm).` : `Regroupement fonctionnel faible: centroïdes analogique/numérique à ${dist.toFixed(2)} mm (<10mm).`,
    details: { analogRefs: analog.map(c=>c.ref), digitalRefs: digital.map(c=>c.ref), centroidAnalog: ca, centroidDigital: cd, distanceMm: Number(dist.toFixed(3)), thresholdMm: 10 } };
}

/** Séparation thermique */
export function checkThermalSeparation(comps: Comp[]): QualityRuleResult {
  const hot = comps.filter(isHeatSource);
  const sens = comps.filter((c) => isThermalSensitive(c) && !isHeatSource(c));
  if (hot.length === 0) {
    return { rule: 'separation_thermique', ok: false, severity: 'warning', needs_review: true,
      message: 'Séparation thermique non prouvable: aucune source thermique identifiée par heuristique.',
      details: { hotRefs: [], sensitiveRefs: sens.map(c=>c.ref), basis: 'heuristic footprint/name/role' } };
  }
  const violations: Array<Record<string, unknown>> = [];
  for (const h of hot) for (const s of sens) {
    const d = Math.hypot(h.xMm-s.xMm, h.yMm-s.yMm);
    if (d < 10) violations.push({ hot: h.ref, sensitive: s.ref, distanceMm: Number(d.toFixed(3)), minMm: 10 });
  }
  return { rule: 'separation_thermique', ok: violations.length === 0, severity: violations.length ? 'warning' : 'info', needs_review: hot.length === 0,
    message: violations.length ? `Séparation thermique insuffisante: ${violations.length} paire(s) < 10mm.` : `Séparation thermique OK (${hot.length} source(s), ${sens.length} sensible(s)).`,
    details: { hotRefs: hot.map(c=>c.ref), sensitiveRefs: sens.map(c=>c.ref), violations, minMm: 10 } };
}

/** Fiduciaux globaux/locaux */
export function checkFiducials(comps: Comp[], board: PlacementState['board']): QualityRuleResult {
  const fids = comps.filter(isFiducial);
  if (fids.length === 0) {
    return { rule: 'fiduciaux_globaux_locaux', ok: false, severity: 'warning', needs_review: true,
      message: 'Aucun fiducial détecté dans le placement/design (donnée absente ou non modélisée).',
      details: { fiducialRefs: [], board, basis: 'component ref/name/footprint contains fiducial' } };
  }
  const e = { minX: board.originX, maxX: board.originX + board.widthMm, minY: board.originY, maxY: board.originY + board.heightMm };
  const inside = fids.filter((f) => f.xMm >= e.minX && f.xMm <= e.maxX && f.yMm >= e.minY && f.yMm <= e.maxY);
  return { rule: 'fiduciaux_globaux_locaux', ok: inside.length === fids.length && fids.length >= 2, severity: inside.length === fids.length ? 'info' : 'warning', needs_review: fids.length < 3,
    message: `Fiduciaux détectés: ${fids.length} (dans plateau: ${inside.length}).`,
    details: { fiducialRefs: fids.map(f=>f.ref), insideCount: inside.length, globalExpectedMin: 2 } };
}

/** #9 HPWL affinée (total Manhattan sur nets connus) */
export function computeHpwlMm(state: PlacementState, design?: Design1): number | null {
  const pos = new Map(state.components.map((c) => [upper(c.ref), { x: c.x, y: c.y }]));
  const nets = design?.netlist?.nets ?? [];
  if (nets.length === 0) return null;
  let total = 0; let used = 0;
  for (const net of nets) {
    const pts: Array<{x:number;y:number}> = [];
    for (const pin of net.pins ?? []) {
      const ref = upper(String(pin).split('.')[0] || '');
      const p = pos.get(ref);
      if (p) pts.push(p);
    }
    // unique refs only
    const uniq = Array.from(new Map(pts.map(p=>[`${p.x}|${p.y}`,p])).values());
    if (uniq.length < 2) continue;
    const xs = uniq.map(p=>p.x), ys = uniq.map(p=>p.y);
    total += (Math.max(...xs)-Math.min(...xs)) + (Math.max(...ys)-Math.min(...ys));
    used++;
  }
  return used > 0 ? Number(total.toFixed(3)) : null;
}

export function checkHpwl(state: PlacementState, design?: Design1): QualityRuleResult {
  const hpwl = computeHpwlMm(state, design);
  if (hpwl == null) {
    return { rule: 'routabilite_hpwl_affinee', ok: false, severity: 'warning', needs_review: true,
      message: 'HPWL non calculable: nets/design absents.', details: { hpwlMm: null } };
  }
  // heuristic threshold: 500mm for this small board
  const threshold = 500;
  const ok = hpwl <= threshold;
  return { rule: 'routabilite_hpwl_affinee', ok, severity: ok ? 'info' : 'warning', needs_review: false,
    message: `HPWL total ${hpwl.toFixed(2)} mm (seuil heuristique ${threshold} mm).`,
    details: { hpwlMm: hpwl, thresholdMm: threshold, basis: 'Manhattan bbox per net, unique component positions' } };
}

/** #6 Cache MGF (simple mémoire process + clé déterministe) */
const MGF_CACHE = new Map<string, { value: QualityEvaluation; at: string }>();
export function mgfCacheKey(state: PlacementState, design?: Design1): string {
  const payload = JSON.stringify({ board: state.board, comps: state.components.map(c=>({r:c.ref,x:c.x,y:c.y,rot:c.rotation,s:c.status})), nets: (design?.netlist?.nets ?? []).map(n=>({n:n.name,p:n.pins})) });
  return createHash('sha256').update(payload).digest('hex').slice(0, 16);
}
export function getMgfCache(key: string) { return MGF_CACHE.get(key) ?? null; }
export function setMgfCache(key: string, value: QualityEvaluation) { MGF_CACHE.set(key, { value, at: new Date().toISOString() }); }
export function clearMgfCache() { MGF_CACHE.clear(); }

export function checkMgfCache(state: PlacementState, design?: Design1): { result: QualityRuleResult; hit: boolean; key: string } {
  const key = mgfCacheKey(state, design);
  const hit = MGF_CACHE.has(key);
  return { hit, key, result: { rule: 'cache_mgf', ok: true, severity: 'info', needs_review: false,
    message: hit ? `Cache MGF hit (${key}).` : `Cache MGF miss (${key}) - évaluation calculée.`,
    details: { key, hit, cacheSize: MGF_CACHE.size } } };
}

/** #10 Feedback loop (file-only JSONL) */
export interface MgfFeedbackEntry { at: string; projectId?: string; rule: string; verdict: string; note?: string; }

export function feedbackPath(projectId = 'global'): string {
  return path.join(process.cwd(), 'data', 'pcb-flux', projectId.replace(/[^a-zA-Z0-9_-]/g,'_'), 'mgf-feedback.jsonl');
}
export function appendMgfFeedback(entry: MgfFeedbackEntry, projectId = 'global'): string {
  const p = feedbackPath(projectId);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.appendFileSync(p, JSON.stringify(entry) + '\n', 'utf8');
  return p;
}
export function readMgfFeedback(projectId = 'global', limit = 20): MgfFeedbackEntry[] {
  const p = feedbackPath(projectId);
  if (!fs.existsSync(p)) return [];
  const lines = fs.readFileSync(p, 'utf8').trim().split(/\r?\n/).filter(Boolean);
  return lines.slice(-limit).map((l) => { try { return JSON.parse(l) as MgfFeedbackEntry; } catch { return null; } }).filter(Boolean) as MgfFeedbackEntry[];
}
export function checkFeedbackLoop(projectId = 'global'): QualityRuleResult {
  const entries = readMgfFeedback(projectId, 1000);
  return { rule: 'feedback_loop', ok: true, severity: 'info', needs_review: false,
    message: `Feedback loop prêt (file-only). ${entries.length} entrée(s) pour ${projectId}.`,
    details: { projectId, entriesCount: entries.length, path: feedbackPath(projectId), storage: 'jsonl-file-only' } };
}

export function evaluateQualityRules(state: PlacementState, design?: Design1, projectId = 'global'): QualityEvaluation {
  const comps = compsFromState(state, design);
  const cache = checkMgfCache(state, design);
  const hpwl = checkHpwl(state, design);
  const results = [
    checkFunctionalGrouping(comps, design),
    checkThermalSeparation(comps),
    checkFiducials(comps, state.board),
    hpwl,
    cache.result,
    checkFeedbackLoop(projectId),
  ];
  const unknowns = results.filter((r) => r.needs_review).map((r) => r.rule);
  const evaluation: QualityEvaluation = { results, globalOk: results.every((r) => r.ok), unknowns, metrics: { hpwlMm: (hpwl.details?.hpwlMm as number | null) ?? null, cache: { hit: cache.hit, key: cache.key } } };
  if (!cache.hit) setMgfCache(cache.key, evaluation);
  return evaluation;
}
