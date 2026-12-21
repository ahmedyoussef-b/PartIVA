import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { DatasheetManifest, DatasheetManifestEntry } from './electrical-knowledge';

export type ElectricalType = 'power_in' | 'power_out' | 'ground' | 'input' | 'output' | 'bidirectional' | 'passive' | 'unknown';

export type PinData = {
  pin_id: string;
  component_ref: string;
  pin_number: string;
  pin_name: string;
  electrical_type: ElectricalType;
  voltage_limits: { min_v: number | null; max_v: number | null; nominal_v: number | null };
  current_limits: { min_a: number | null; max_a: number | null; nominal_a: number | null };
  source_references: Array<{ source: string; ref: string; locator: string; confidence: 'high' | 'medium' | 'low' }>;
  verification_status: 'verified' | 'needs_review' | 'unknown' | 'fixture';
  notes: string;
};

export type PinCandidate = {
  ref: string;
  datasheet?: { path: string; hash: string; source: string } | null;
  pins: PinData[];
  unknowns: string[];
  status: 'extracted' | 'partial' | 'unknown' | 'fixture';
};

export type PinManifest = {
  projectId?: string;
  generatedAt: string;
  refs: string[];
  candidates: PinCandidate[];
  summary: { extracted: number; partial: number; unknown: number; pins: number };
};

type ExtractOptions = { now?: () => Date; projectId?: string };

function n(v: number | null): number | null { return typeof v === 'number' && Number.isFinite(v) ? v : null; }

function makePin(ref: string, pinNumber: string, pinName: string, electricalType: ElectricalType, src: DatasheetManifestEntry | null, opts: Partial<PinData> = {}): PinData {
  const sourceReferences = opts.source_references ?? (src ? [{ source: 'datasheet', ref: src.path, locator: opts.notes || 'datasheet (local manifest)', confidence: 'medium' as const }] : []);
  const hasValues = !!(opts.voltage_limits && Object.values(opts.voltage_limits).some((x) => x !== null)) || !!(opts.current_limits && Object.values(opts.current_limits).some((x) => x !== null)) || electricalType !== 'unknown';
  const verification_status = opts.verification_status ?? (hasValues && src ? 'needs_review' : 'unknown');
  // enforce rule: no non-null value without source reference
  const v = opts.voltage_limits ?? { min_v: null, max_v: null, nominal_v: null };
  const c = opts.current_limits ?? { min_a: null, max_a: null, nominal_a: null };
  const hasNonNull = [v.min_v, v.max_v, v.nominal_v, c.min_a, c.max_a, c.nominal_a].some((x) => x !== null);
  const safeRefs = hasNonNull && sourceReferences.length === 0 ? [] : sourceReferences;
  const safeVerification = hasNonNull && safeRefs.length === 0 ? 'unknown' : verification_status;
  return {
    pin_id: `${ref}.${pinNumber}`,
    component_ref: ref,
    pin_number: pinNumber,
    pin_name: pinName,
    electrical_type: electricalType,
    voltage_limits: { min_v: n(v.min_v), max_v: n(v.max_v), nominal_v: n(v.nominal_v) },
    current_limits: { min_a: n(c.min_a), max_a: n(c.max_a), nominal_a: n(c.nominal_a) },
    source_references: safeRefs,
    verification_status: safeVerification,
    notes: opts.notes ?? '',
  };
}

function firstNumber(text: string, patterns: RegExp[]): number | null {
  for (const re of patterns) {
    const m = text.match(re);
    if (m) {
      const raw = (m[1] ?? m[0]).replace(',', '.');
      const v = Number(raw);
      if (Number.isFinite(v)) return v;
    }
  }
  return null;
}

function extractNE555(text: string, ref: string, src: DatasheetManifestEntry): PinCandidate {
  // Deterministic extraction from known TI NE555 datasheet text (local). No invention.
  const supplyMin = firstNumber(text, [/(4\.5)\s*V\s*to\s*16\s*V/i, /Supply voltage[^0-9]{0,40}(4\.5)\s+16/i]);
  const supplyMax = firstNumber(text, [/4\.5\s*V\s*to\s*(16)\s*V/i, /Supply voltage[^0-9]{0,40}4\.5\s+(16)/i]);
  // Output current: datasheet lists ±225 mA (abs max) and ±200 mA (recommended). Keep as max_a with note.
  const outputMaxMa = firstNumber(text, [/Output current[^\n]{0,40}?([0-9]{2,3})\s*mA/i]);
  // RESET voltage level (TI NE555): row "RESET voltage level 0.3 0.7 1 V" (min/typ/max, NA555/NE555/SA555).
  const resetMatch = text.match(/RESET\s+voltage\s+level\s+([0-9]+(?:\.[0-9]+)?)\s+([0-9]+(?:\.[0-9]+)?)\s+([0-9]+(?:\.[0-9]+)?)\s*V/i);
  const resetMinV = resetMatch ? Number(resetMatch[1]) : null;
  const resetTypV = resetMatch ? Number(resetMatch[2]) : null;
  const resetMaxV = resetMatch ? Number(resetMatch[3]) : null;
  // Supply current ICC (conditional). Use max from "Output low, no load, VCC = 15V ... 10 15 mA" (NE555/NA555/SA555 row).
  const iccMatch = text.match(/Supply\s+current[\s\S]{0,220}?Output\s+low,\s*no\s+load,\s*VCC\s*=\s*15V[^\n]*?([0-9]+(?:\.[0-9]+)?)\s+([0-9]+(?:\.[0-9]+)?)\s*mA/i);
  const iccMaxMa = iccMatch ? Number(iccMatch[2]) : null;
  // VOH/VOL are present but conditional (depend on VCC/IOH/IOL and output state) and do not map honestly to a single voltage_limits range.
  const hasVohVol = /High-level\s+output\s+voltage/i.test(text) && /Low-level\s+output\s+voltage/i.test(text);

  const hasSupply = supplyMin !== null || supplyMax !== null;
  const hasReset = resetMinV !== null && resetMaxV !== null;
  const hasIcc = iccMaxMa !== null && Number.isFinite(iccMaxMa);
  const baseRef = { source: 'datasheet', ref: src.path, locator: 'NE555 datasheet (local rag_data)', confidence: 'medium' as const };
  const supplyRef = { ...baseRef, locator: 'TI NE555 datasheet: supply voltage 4.5V to 16V (recommended), Table/Recommended Operating Conditions' };
  const outRef = { ...baseRef, locator: 'TI NE555 datasheet: output current (mA), Recommended Operating Conditions/Abs Max' };
  const pinRef = { ...baseRef, locator: 'TI NE555 datasheet: Pin Functions table (TRIG/OUT/RESET/CONT/THRES/DISCH/VCC/GND)' };
  const resetRef = { ...baseRef, locator: 'TI NE555 datasheet: RESET voltage level (Electrical Characteristics, NA555/NE555/SA555 row)' };
  const iccRef = { ...baseRef, locator: 'TI NE555 datasheet: Supply current ICC (Electrical Characteristics, output low no load VCC=15V, NE555/NA555/SA555 row)' };
  const voRef = { ...baseRef, locator: 'TI NE555 datasheet: VOH/VOL output voltage levels (Electrical Characteristics, conditional on VCC/IO)' };

  const pins: PinData[] = [
    makePin(ref, '1', 'GND', 'ground', src, { notes: 'Ground. Source: TI NE555 pin functions. Pas de limite numérique à extraire.', source_references: [pinRef], verification_status: 'needs_review' }),
    makePin(ref, '2', 'TRIG', 'input', src, { notes: 'Trigger input. Seuil relatif à VCC/CONT (non limite absolue statique) — non extrait.', source_references: [pinRef], verification_status: 'needs_review' }),
    makePin(ref, '3', 'OUT', 'output', src, {
      notes: hasVohVol
        ? 'Output. Courant max extrait (mA, signe/direction non modélisé). VOH/VOL présents dans datasheet mais conditionnels (VCC/IOH/IOL) et non mappables honnêtement en une seule plage voltage_limits — conservé needs_review.'
        : 'Output. Current limit extracted from datasheet text (mA, sign/direction not modeled).',
      current_limits: { min_a: null, max_a: outputMaxMa !== null ? outputMaxMa / 1000 : null, nominal_a: null },
      source_references: [pinRef, ...(outputMaxMa !== null ? [outRef] : []), ...(hasVohVol ? [voRef] : [])],
      verification_status: outputMaxMa !== null ? 'needs_review' : 'unknown',
    }),
    makePin(ref, '4', 'RESET', 'input', src, {
      notes: hasReset
        ? 'Active low reset input. RESET voltage level extrait (min/typ/max, NA555/NE555/SA555). Seuil actif bas (condition fonctionnelle) documenté en note.'
        : 'Active low reset input. Voltage limits not explicitly extracted (null).',
      voltage_limits: { min_v: resetMinV, max_v: resetMaxV, nominal_v: resetTypV },
      source_references: [pinRef, ...(hasReset ? [resetRef] : [])],
      verification_status: hasReset ? 'verified' : 'needs_review',
    }),
    makePin(ref, '5', 'CONT', 'bidirectional', src, { notes: 'Control voltage. Seuil relatif à VCC (2/3 VCC) — non extrait comme limite absolue.', source_references: [pinRef], verification_status: 'needs_review' }),
    makePin(ref, '6', 'THRES', 'input', src, { notes: 'Threshold input. Seuil relatif à VCC/CONT — non extrait comme limite absolue.', source_references: [pinRef], verification_status: 'needs_review' }),
    makePin(ref, '7', 'DISCH', 'output', src, { notes: 'Discharge open-collector output. Limites conditionnelles (VCC/IO) — non extraites.', source_references: [pinRef], verification_status: 'needs_review' }),
    makePin(ref, '8', 'VCC', 'power_in', src, {
      notes: hasIcc
        ? 'Supply voltage extrait. ICC supply current max extrait (condition: output low, no load, VCC=15V, NE555/NA555/SA555).'
        : 'Supply voltage. Extracted from local TI NE555 datasheet text. ICC non extrait de façon déterministe.',
      voltage_limits: { min_v: supplyMin, max_v: supplyMax, nominal_v: null },
      current_limits: { min_a: null, max_a: hasIcc ? iccMaxMa / 1000 : null, nominal_a: null },
      source_references: [pinRef, ...(hasSupply ? [supplyRef] : []), ...(hasIcc ? [iccRef] : [])],
      verification_status: hasSupply && hasIcc ? 'verified' : (hasSupply ? 'needs_review' : 'unknown'),
    }),
  ];

  const unknowns: string[] = [];
  if (!hasSupply) unknowns.push('VCC supply limits not found by deterministic parser (needs_review).');
  if (!hasReset) unknowns.push('RESET voltage level not found by deterministic parser (needs_review).');
  if (!hasIcc) unknowns.push('VCC ICC supply current not found by deterministic parser (needs_review).');
  if (hasVohVol) unknowns.push('OUT VOH/VOL présents mais conditionnels (VCC/IO) — non mappés en voltage_limits unique (needs_review).');
  for (const p of pins) {
    if (p.voltage_limits.min_v === null && p.voltage_limits.max_v === null && p.voltage_limits.nominal_v === null && p.current_limits.min_a === null && p.current_limits.max_a === null && p.current_limits.nominal_a === null) {
      // electrical type known from pin functions table, but electrical limits unknown
    }
  }
  return { ref, datasheet: { path: src.path, hash: src.hash, source: src.source }, pins, unknowns, status: hasSupply ? 'partial' : 'unknown' };
}

function extractAMS1117(text: string, ref: string, src: DatasheetManifestEntry): PinCandidate {
  const vinMax = firstNumber(text, [/Input\s+Supply\s+Voltage\s+VIN\s+([0-9]+(?:\.[0-9]+)?)\s*V/i, /VIN\s+([0-9]+(?:\.[0-9]+)?)\s*V/i]);
  void (firstNumber(text, [/([0-9]+(?:\.[0-9]+)?)\s*A\s+LDO\s+Voltage\s+Regulator/i, /IOUT\s*=\s*10mA,\s*VIN/i]) ? 1 : firstNumber(text, [/([1])A/]));
  // better: look for 1A current capability in text
  const ioutMaxA = firstNumber(text, [/typical voltage dropout is only 1\.2V at\s*([0-9]+(?:\.[0-9]+)?)A/i]) ?? (text.match(/\b1A\b/) ? 1 : null);
  const baseRef = { source: 'datasheet', ref: src.path, locator: 'AMS1117 datasheet (local rag_data)', confidence: 'medium' as const };
  const pinRef = { ...baseRef, locator: 'AMS1117 datasheet: pinout/typical application (VIN/VOUT/GND|ADJ)' };
  const vinRef = { ...baseRef, locator: 'AMS1117 datasheet: Absolute Maximum Ratings / Input Supply Voltage VIN' };
  const iRef = { ...baseRef, locator: 'AMS1117 datasheet: features/text indicates 1A LDO (current capability) - needs_review' };

  const pins: PinData[] = [
    makePin(ref, '1', 'ADJ/GND', 'ground', src, { notes: 'ADJ (adjustable) or GND (fixed) depending on variant. Variant not resolved from project.', source_references: [pinRef], verification_status: 'needs_review' }),
    makePin(ref, '2', 'VOUT', 'power_out', src, {
      notes: 'Regulated output. Output voltage variant-specific; not extracted as a single proven value. Variante AMS1117 (fixed/adjustable) non résolue.',
      current_limits: { min_a: null, max_a: ioutMaxA, nominal_a: null },
      source_references: [pinRef, ...(ioutMaxA !== null ? [iRef] : [])],
      verification_status: ioutMaxA !== null ? 'needs_review' : 'unknown',
    }),
    makePin(ref, '3', 'VIN', 'power_in', src, {
      notes: 'Input supply voltage. Max extracted from datasheet text (sourcé).',
      voltage_limits: { min_v: null, max_v: vinMax, nominal_v: null },
      source_references: [pinRef, ...(vinMax !== null ? [vinRef] : [])],
      verification_status: vinMax !== null ? 'verified' : 'unknown',
    }),
  ];
  const unknowns: string[] = [];
  if (vinMax === null) unknowns.push('VIN max not found by deterministic parser.');
  if (ioutMaxA === null) unknowns.push('IOUT max not found by deterministic parser.');
  unknowns.push('AMS1117 variant (fixed voltage vs adjustable) not resolved from project; pin 1/output voltage need review.');
  return { ref, datasheet: { path: src.path, hash: src.hash, source: src.source }, pins, unknowns, status: (vinMax !== null || ioutMaxA !== null) ? 'partial' : 'unknown' };
}

function extractGenericUnknown(ref: string, src: DatasheetManifestEntry | null, reason: string): PinCandidate {
  return { ref, datasheet: src ? { path: src.path, hash: src.hash, source: src.source } : null, pins: [], unknowns: [reason], status: 'unknown' };
}

function parseFixtureNumber(token: string | undefined): number | null {
  if (!token) return null;
  const m = token.match(/-?\d+(?:[.,]\d+)?/);
  if (!m) return null;
  const v = Number(m[0].replace(',', '.'));
  return Number.isFinite(v) ? v : null;
}

function extractFixture(text: string, ref: string, src: DatasheetManifestEntry): PinCandidate {
  // Deterministic extraction from local fixture file (NOT a real datasheet).
  // Values are example-only and explicitly marked fixture.
  const pins: PinData[] = [];
  const lines = text.split(/\r?\n/);
  for (const line of lines) {
    const m = line.match(/^\s*-\s*PIN\s+(\S+)\s+NAME\s+(\S+)\s+TYPE\s+(\S+)(.*)$/i);
    if (!m) continue;
    const pinNumber = m[1] ?? '';
    const pinName = m[2] ?? '';
    const electricalType = ((m[3] ?? 'unknown').toLowerCase() as ElectricalType);
    const rest = m[4] || '';
    const vMax = parseFixtureNumber(rest.match(/V_MAX\s+([^\s]+)/i)?.[1]);
    const vMin = parseFixtureNumber(rest.match(/V_MIN\s+([^\s]+)/i)?.[1]);
    const vNom = parseFixtureNumber(rest.match(/V_NOM\s+([^\s]+)/i)?.[1]);
    const iMax = parseFixtureNumber(rest.match(/I_MAX\s+([^\s]+)/i)?.[1]);
    const iMin = parseFixtureNumber(rest.match(/I_MIN\s+([^\s]+)/i)?.[1]);
    const iNom = parseFixtureNumber(rest.match(/I_NOM\s+([^\s]+)/i)?.[1]);
    const noteMatch = rest.match(/NOTE\s+"([^"]+)"/i);
    const note = (noteMatch?.[1] || 'Fixture value (example only).') + ' [FIXTURE - NOT REAL DATASHEET]';
    const baseRef = { source: 'fixture' as const, ref: src.path, locator: 'fixture locale (valeurs exemple, non datasheet réelle)', confidence: 'low' as const };
    pins.push(makePin(ref, pinNumber, pinName, electricalType, src, {
      voltage_limits: { min_v: vMin, max_v: vMax, nominal_v: vNom },
      current_limits: { min_a: iMin, max_a: iMax, nominal_a: iNom },
      source_references: [baseRef],
      verification_status: 'fixture',
      notes: note,
    }));
  }
  const unknowns: string[] = [];
  if (pins.length === 0) unknowns.push('Fixture présente mais aucun pin parsé (format fixture invalide).');
  unknowns.push('FIXTURE: valeurs d\'exemple uniquement, pas de datasheet réelle vérifiée.');
  return {
    ref,
    datasheet: { path: src.path, hash: src.hash, source: src.source },
    pins,
    unknowns,
    status: pins.length > 0 ? 'fixture' : 'unknown',
  };
}

export async function extractPinData(datasheetPath: string, ref: string, src: DatasheetManifestEntry): Promise<PinCandidate> {
  let text = '';
  try {
    text = await fs.readFile(datasheetPath, 'utf8');
  } catch (e) {
    return extractGenericUnknown(ref, src, `Datasheet unreadable: ${e instanceof Error ? e.message : String(e)}`);
  }
  const refUp = ref.toUpperCase();
  const hay = `${src.component ?? ''} ${src.path} ${src.source} ${text.slice(0, 2000)}`.toLowerCase();
  const isFixture = src.source === 'fixture' || src.sourceType === 'fixture' || hay.includes('fixture locale') || hay.includes('fixture://');
  if (isFixture) return extractFixture(text, ref, src);
  if (refUp === 'U1' || hay.includes('ne555') || hay.includes('lm555')) return extractNE555(text, ref, src);
  if (refUp === 'LDO' || hay.includes('ams1117') || hay.includes('ldo')) return extractAMS1117(text, ref, src);
  return extractGenericUnknown(ref, src, 'No deterministic extractor for this component/datasheet; needs_review.');
}

export async function buildPinManifest(
  refs: string[],
  manifestLOT1: DatasheetManifest,
  options: ExtractOptions = {},
): Promise<PinManifest> {
  const now = (options.now ?? (() => new Date()))();
  const uniqRefs = [...new Set(refs.map((r) => r.trim().toUpperCase()).filter(Boolean))];
  const byRef = new Map<string, DatasheetManifestEntry>();
  for (const e of manifestLOT1.entries ?? []) byRef.set(e.ref.toUpperCase(), e);

  const candidates: PinCandidate[] = [];
  for (const ref of uniqRefs) {
    const entry = byRef.get(ref);
    if (!entry) {
      candidates.push(extractGenericUnknown(ref, null, `No local datasheet in LOT1 manifest for ${ref} (collecte locale uniquement).`));
      continue;
    }
    const dsPath = path.isAbsolute(entry.path) ? entry.path : path.join(process.cwd(), entry.path);
    candidates.push(await extractPinData(dsPath, ref, entry));
  }

  const summary = {
    extracted: candidates.filter((c) => c.status === 'extracted').length,
    partial: candidates.filter((c) => c.status === 'partial').length,
    unknown: candidates.filter((c) => c.status === 'unknown').length,
    fixture: candidates.filter((c) => c.status === 'fixture').length,
    pins: candidates.reduce((acc, c) => acc + c.pins.length, 0),
  };
  return { projectId: options.projectId ?? manifestLOT1.projectId, generatedAt: now.toISOString(), refs: uniqRefs, candidates, summary };
}

export async function writePinManifest(filePath: string, manifest: PinManifest): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, JSON.stringify(manifest, null, 2), 'utf8');
}
