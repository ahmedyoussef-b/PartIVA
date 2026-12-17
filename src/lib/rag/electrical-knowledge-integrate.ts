import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { ValidatedPinData } from './electrical-knowledge-validate';

export type EnrichedNetPin = {
  pin: string;
  componentRef: string;
  pinKey: string;
  electrical: {
    pin_name: string;
    electrical_type: ValidatedPinData['electrical_type'];
    voltage_limits: ValidatedPinData['voltage_limits'];
    current_limits: ValidatedPinData['current_limits'];
    source_references: ValidatedPinData['source_references'];
    verification_status: ValidatedPinData['verification_status'];
    validation_status: ValidatedPinData['validation_status'];
    validation_notes: ValidatedPinData['validation_notes'];
  } | null;
  unknown: string | null;
};

export type EnrichedNet = {
  name: string;
  pins: string[];
  pinDetails: EnrichedNetPin[];
};

export type IntegrationResult = {
  projectId: string;
  sourceFile: string | null;
  nets: EnrichedNet[];
  unknowns: string[];
  summary: { nets: number; pins: number; enriched: number; unknown: number; needs_review: number; fixture: number };
};

export type LoadedValidatedPins = {
  projectId: string;
  sourceFile: string;
  pins: ValidatedPinData[];
  unknowns: string[];
};

function dataRoot(): string {
  return path.join(process.cwd(), 'data', 'rag-electrical');
}

export async function loadValidatedPins(projectId: string): Promise<LoadedValidatedPins> {
  const sourceFile = path.join(dataRoot(), projectId, 'pins-validated.json');
  try {
    const raw = await fs.readFile(sourceFile, 'utf8');
    const parsed = JSON.parse(raw) as { pins?: ValidatedPinData[]; unknowns?: string[]; projectId?: string };
    const pins = Array.isArray(parsed?.pins) ? parsed.pins : [];
    const unknowns = Array.isArray(parsed?.unknowns) ? [...parsed.unknowns] : [];
    if (!Array.isArray(parsed?.pins)) unknowns.push('pins-validated.json: champ pins absent ou invalide');
    return { projectId, sourceFile, pins, unknowns };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      projectId,
      sourceFile,
      pins: [],
      unknowns: [`pins-validated.json absent ou illisible (${sourceFile}): ${msg}`],
    };
  }
}

function normalizeRef(v: string): string {
  return String(v || '').trim().toUpperCase();
}

function splitPin(pin: string): { componentRef: string; pinKey: string } {
  const raw = String(pin || '').trim();
  const idx = raw.indexOf('.');
  if (idx <= 0) return { componentRef: normalizeRef(raw), pinKey: '' };
  return { componentRef: normalizeRef(raw.slice(0, idx)), pinKey: raw.slice(idx + 1).trim() };
}

function indexValidatedPins(validatedPins: ValidatedPinData[]): Map<string, ValidatedPinData> {
  const map = new Map<string, ValidatedPinData>();
  for (const p of validatedPins) {
    const ref = normalizeRef(p.component_ref);
    const num = String(p.pin_number ?? '').trim();
    const id = String(p.pin_id ?? '').trim().toUpperCase();
    if (id) map.set(id, p);
    if (ref && num) map.set(`${ref}.${num}`.toUpperCase(), p);
    if (ref && p.pin_name) map.set(`${ref}.${String(p.pin_name).trim().toUpperCase()}`, p);
  }
  return map;
}

export function enrichNetPins(
  net: { name: string; pins: string[] },
  validatedPins: ValidatedPinData[],
): EnrichedNet {
  const idx = indexValidatedPins(validatedPins);
  const pinDetails: EnrichedNetPin[] = (net.pins || []).map((pin) => {
    const { componentRef, pinKey } = splitPin(pin);
    const candidates = [normalizeRef(pin), `${componentRef}.${String(pinKey).toUpperCase()}`].filter(Boolean);
    const found = candidates.map((k) => idx.get(k)).find(Boolean) ?? null;

    if (!found) {
      return {
        pin,
        componentRef,
        pinKey,
        electrical: null,
        unknown: `Aucune donnée électrique validée pour ${pin} (source: pins-validated.json)`,
      };
    }

    return {
      pin,
      componentRef,
      pinKey,
      electrical: {
        pin_name: found.pin_name,
        electrical_type: found.electrical_type,
        voltage_limits: found.voltage_limits,
        current_limits: found.current_limits,
        source_references: found.source_references,
        verification_status: found.verification_status,
        validation_status: found.validation_status,
        validation_notes: found.validation_notes,
      },
      unknown: null,
    };
  });

  return { name: net.name, pins: [...(net.pins || [])], pinDetails };
}

export function enrichNetlist(
  projectId: string,
  nets: Array<{ name: string; pins: string[] }>,
  loaded: LoadedValidatedPins,
): IntegrationResult {
  const enriched = (nets || []).map((n) => enrichNetPins(n, loaded.pins));
  const allPins = enriched.flatMap((n) => n.pinDetails);
  const unknowns = [...loaded.unknowns];
  for (const p of allPins) if (p.unknown) unknowns.push(p.unknown);
  const uniqueUnknowns = [...new Set(unknowns)];
  return {
    projectId,
    sourceFile: loaded.pins.length > 0 || loaded.unknowns.length === 0 ? loaded.sourceFile : loaded.sourceFile,
    nets: enriched,
    unknowns: uniqueUnknowns,
    summary: {
      nets: enriched.length,
      pins: allPins.length,
      enriched: allPins.filter((p) => p.electrical !== null).length,
      unknown: allPins.filter((p) => p.electrical === null).length,
      needs_review: allPins.filter((p) => p.electrical?.validation_status === 'needs_review').length,
      fixture: allPins.filter((p) => p.electrical?.validation_status === 'fixture').length,
    },
  };
}
