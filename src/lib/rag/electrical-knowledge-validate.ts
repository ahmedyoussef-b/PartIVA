import type { PinData } from './electrical-knowledge-extract';

export type ValidationStatus = 'validated' | 'needs_review' | 'unknown' | 'fixture';

export type ValidatedPinData = PinData & {
  validation_status: ValidationStatus;
  validation_notes: string[];
};

export type PinConflict = {
  pin_id: string;
  sources: string[];
  values: Array<{
    source: string;
    voltage_limits: PinData['voltage_limits'];
    current_limits: PinData['current_limits'];
  }>;
  resolution: 'kept_both_needs_review';
};

export type ConflictReport = {
  conflicts: PinConflict[];
  no_conflicts: boolean;
  rules_applied: ['R1', 'R2', 'R3', 'R4', 'R5'];
};

export type ValidationResult = {
  projectId?: string;
  generatedAt: string;
  pins: ValidatedPinData[];
  report: ConflictReport;
  unknowns: string[];
  summary: { total: number; validated: number; needs_review: number; unknown: number; conflicts: number };
};

type BuildOptions = { now?: () => Date; projectId?: string };

function hasNonNullLimit(pin: PinData): boolean {
  const v = pin.voltage_limits ?? { min_v: null, max_v: null, nominal_v: null };
  const c = pin.current_limits ?? { min_a: null, max_a: null, nominal_a: null };
  return [v.min_v, v.max_v, v.nominal_v, c.min_a, c.max_a, c.nominal_a].some((x) => x !== null);
}

function limitsSignature(pin: PinData): string {
  const v = pin.voltage_limits ?? { min_v: null, max_v: null, nominal_v: null };
  const c = pin.current_limits ?? { min_a: null, max_a: null, nominal_a: null };
  return JSON.stringify({ v, c });
}

function sourceKey(pin: PinData): string {
  const refs = (pin.source_references ?? []).map((r) => r.ref || r.source || '').filter(Boolean);
  return refs.length ? refs.join('|') : '(no-source)';
}

export function validatePinData(pin: PinData): { validation_status: ValidationStatus; validation_notes: string[] } {
  const notes: string[] = [];
  let status: ValidationStatus = 'validated';

  // R1 — Structure PinData
  const missing: string[] = [];
  if (!pin.pin_id || !String(pin.pin_id).trim()) missing.push('pin_id');
  if (!pin.component_ref || !String(pin.component_ref).trim()) missing.push('component_ref');
  if (!pin.pin_name || !String(pin.pin_name).trim()) missing.push('pin_name');
  if (!pin.electrical_type || !String(pin.electrical_type).trim()) missing.push('electrical_type');
  if (missing.length > 0) {
    notes.push(`R1: champs manquants/vides: ${missing.join(', ')}`);
    status = 'needs_review';
  }

  // R2 — Cohérence min/max
  const v = pin.voltage_limits ?? { min_v: null, max_v: null, nominal_v: null };
  const c = pin.current_limits ?? { min_a: null, max_a: null, nominal_a: null };
  if (v.min_v !== null && v.max_v !== null && v.min_v > v.max_v) {
    notes.push(`R2: voltage_limits incohérent (min_v ${v.min_v} > max_v ${v.max_v})`);
    status = 'needs_review';
  }
  if (c.min_a !== null && c.max_a !== null && c.min_a > c.max_a) {
    notes.push(`R2: current_limits incohérent (min_a ${c.min_a} > max_a ${c.max_a})`);
    status = 'needs_review';
  }

  // R3 — Source obligatoire si valeur non-null
  if (hasNonNullLimit(pin) && (!pin.source_references || pin.source_references.length === 0)) {
    notes.push('R3: valeur non-null sans source_references');
    status = 'needs_review';
  }

  // R5 — Au moins un champ limite non-null + source pour valider (sinon needs_review justifié)
  if (status === 'validated' && !hasNonNullLimit(pin)) {
    notes.push('R5: aucun champ limite non-null — needs_review justifié (pin sans limite numérique sourcée)');
    status = 'needs_review';
  }

  // Unknown if no electrical info at all and already unknown
  if (pin.verification_status === 'unknown' && !hasNonNullLimit(pin) && pin.electrical_type === 'unknown') {
    notes.push('Pin sans données électriques (unknown)');
    status = 'unknown';
  }

  // Preserve fixture marker (example-only data, not real datasheet)
  if (pin.verification_status === 'fixture') {
    notes.push("FIXTURE: valeur d'exemple locale (pas datasheet réelle vérifiée) — à remplacer par datasheet réelle");
    if (status === 'validated') status = 'fixture';
  }

  // Preserve needs_review from extraction/ambiguity if no hard error but extractor flagged it
  if (status === 'validated' && pin.verification_status === 'needs_review') {
    notes.push("Hérité LOT2: needs_review (extraction heuristique/non prouvée)");
    status = 'needs_review';
  }

  if (notes.length === 0) notes.push('R1-R5 OK');
  return { validation_status: status, validation_notes: notes };
}

export function detectConflicts(pins: PinData[]): ConflictReport {
  const byId = new Map<string, PinData[]>();
  for (const p of pins) {
    const key = p.pin_id || `${p.component_ref}.${p.pin_number}`;
    const arr = byId.get(key) ?? [];
    arr.push(p);
    byId.set(key, arr);
  }

  const conflicts: PinConflict[] = [];
  for (const [pin_id, group] of byId.entries()) {
    if (group.length < 2) continue;
    // R4: conflict if same pin_id but different value signatures from different sources
    const bySig = new Map<string, PinData[]>();
    for (const p of group) bySig.set(limitsSignature(p), [...(bySig.get(limitsSignature(p)) ?? []), p]);
    if (bySig.size <= 1) continue;
    const sources = [...new Set(group.map(sourceKey))];
    if (sources.length < 2) {
      // different values but same source ref: still contradictory
    }
    conflicts.push({
      pin_id,
      sources,
      values: group.map((p) => ({ source: sourceKey(p), voltage_limits: p.voltage_limits, current_limits: p.current_limits })),
      resolution: 'kept_both_needs_review',
    });
  }

  return { conflicts, no_conflicts: conflicts.length === 0, rules_applied: ['R1', 'R2', 'R3', 'R4', 'R5'] };
}

export function buildValidationResult(pins: PinData[], options: BuildOptions = {}): ValidationResult {
  const now = (options.now ?? (() => new Date()))();
  const report = detectConflicts(pins);
  const conflictIds = new Set(report.conflicts.map((c) => c.pin_id));

  const validatedPins: ValidatedPinData[] = pins.map((pin) => {
    const base = validatePinData(pin);
    const notes = [...base.validation_notes];
    let status = base.validation_status;
    if (conflictIds.has(pin.pin_id)) {
      notes.push('R4: conflit multi-sources pour ce pin_id (conserver les deux + needs_review)');
      status = 'needs_review';
    }
    return { ...pin, validation_status: status, validation_notes: notes };
  });

  const unknowns: string[] = [];
  for (const p of validatedPins) {
    if (p.validation_status === 'unknown') unknowns.push(`${p.pin_id}: no electrical data`);
  }

  const summary = {
    total: validatedPins.length,
    validated: validatedPins.filter((p) => p.validation_status === 'validated').length,
    needs_review: validatedPins.filter((p) => p.validation_status === 'needs_review').length,
    unknown: validatedPins.filter((p) => p.validation_status === 'unknown').length,
    conflicts: report.conflicts.length,
    fixture: validatedPins.filter((p) => p.validation_status === 'fixture').length,
  };

  return { projectId: options.projectId, generatedAt: now.toISOString(), pins: validatedPins, report, unknowns, summary };
}

export function pinManifestToJson(result: ValidationResult): string {
  return JSON.stringify(result, null, 2);
}
