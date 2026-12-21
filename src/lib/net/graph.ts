// LOT 1 / E.3-a — Graphe électrique pin-level, SOURCE UNIQUE.
// Les champs inconnus restent null avec validation_status "needs_review" :
// aucune valeur par défaut arbitraire (D-NET-PIN-DATA-ABSENT).
// nets-generation.ts importe ce module ; il ne duplique pas le graphe.

import { getFootprintPadNumbers } from '@/lib/pcb/kicad-footprints';

export const NEEDS_REVIEW = 'needs_review';

export interface GraphComponent {
  component_id: string;
  reference: string;
  library_id: string | null;
  value: string | null;
  footprint_id: string | null;
  datasheet_reference: string | null;
  source: string;
  validation_status: string;
}

export interface GraphPin {
  pin_id: string;
  component_id: string;
  pin_number: string;
  pin_name: string | null;
  electrical_type: string | null;
  functions: string[] | null;
  voltage_limits: { min: number | null; max: number | null } | null;
  current_limits: { min: number | null; max: number | null } | null;
  source_references: string[];
  validation_status: string;
}

export interface GraphNet {
  net_id: string;
  net_name: string;
  net_type: string;
  member_pin_ids: string[];
  constraints: string[];
  source_requirements: string[];
  origin: string;
  status: string;
}

export interface GraphNetConstraint {
  constraint_id: string;
  constraint_type: 'HARD' | 'SOFT' | 'UNKNOWN';
  severity: string | null;
  target: string;
  expected_value: number | null;
  unit: string | null;
  source: string;
  verification_method: string | null;
  status: string;
}

export interface ElectricalGraph {
  projectId: string;
  generatedAt: string;
  components: GraphComponent[];
  pins: GraphPin[];
  nets: GraphNet[];
  constraints: GraphNetConstraint[];
  unknowns: string[];
}

export interface GraphComponentInput {
  ref: string;
  name?: string | null;
  value?: string | null;
  footprint?: string | null;
  x?: number | null;
  y?: number | null;
  rotation?: number | null;
}

export interface GraphNetInput {
  name: string;
  pins: string[];
  type?: string | null;
}

export interface ValidatedPinLimits {
  voltage_limits: { min_v: number | null; max_v: number | null; nominal_v: number | null } | null;
  current_limits: { min_a: number | null; max_a: number | null; nominal_a: number | null } | null;
  validation_status: string;
}

export interface GraphInput {
  projectId: string;
  components: GraphComponentInput[];
  nets: GraphNetInput[];
  rules?: string[];
  ragContext?: string;
  projectContext?: unknown;
  source?: string;
  /** RAG pins validés (data/rag-electrical/<projectId>/pins-validated.json). Optionnel. */
  validatedPins?: Map<string, ValidatedPinLimits>;
  /** Signalement explicite si pins-validated.json absent/illisible. */
  validatedPinsUnknowns?: string[];
}

function splitFootprint(footprint: string | null | undefined): { lib: string; name: string } {
  const fp = (footprint ?? '').trim();
  if (!fp) return { lib: '', name: '' };
  if (fp.includes(':')) {
    const [lib, name] = fp.split(':', 2);
    return { lib: lib ?? '', name: name ?? '' };
  }
  return { lib: '', name: fp };
}

function inferNetType(name: string, declared?: string | null): string {
  if (declared && declared.trim()) return declared.trim();
  if (/vcc|vdd|5v|3v3|power/i.test(name)) return 'power';
  if (/gnd|ground|vss/i.test(name)) return 'ground';
  return 'signal';
}

function hasAnyLimit(v: { min_v: number | null; max_v: number | null; nominal_v: number | null } | null | undefined): boolean {
  if (!v) return false;
  return v.min_v !== null || v.max_v !== null || v.nominal_v !== null;
}
function hasAnyCurrent(c: { min_a: number | null; max_a: number | null; nominal_a: number | null } | null | undefined): boolean {
  if (!c) return false;
  return c.min_a !== null || c.max_a !== null || c.nominal_a !== null;
}
function toGraphVoltage(v: ValidatedPinLimits['voltage_limits'] | undefined): { min: number | null; max: number | null } | null {
  if (!hasAnyLimit(v)) return null;
  return { min: v?.min_v ?? null, max: v?.max_v ?? null };
}
function toGraphCurrent(c: ValidatedPinLimits['current_limits'] | undefined): { min: number | null; max: number | null } | null {
  if (!hasAnyCurrent(c)) return null;
  return { min: c?.min_a ?? null, max: c?.max_a ?? null };
}

/** Construit le graphe pin-level à partir des sources déjà chargées par l'appelant. */
export function buildElectricalGraph(input: GraphInput): ElectricalGraph {
  const projectId = input.projectId;
  const source = input.source ?? 'placement-state+DESIGN1+nets-*.json';
  const unknowns: string[] = [];
  const components: GraphComponent[] = input.components.map((c) => {
    const { lib, name } = splitFootprint(c.footprint);
    return {
      component_id: `cmp:${projectId}:${c.ref}`,
      reference: c.ref,
      library_id: lib || null,
      value: c.value ?? null,
      footprint_id: name || null,
      datasheet_reference: null,
      source,
      validation_status: NEEDS_REVIEW,
    };
  });

  // Numéros de broches : empreinte KiCad installée (source réelle), sinon les
  // broches observées dans les nets, sinon liste vide explicitement inconnue.
  const netPinsByRef = new Map<string, Map<string, string[]>>();
  for (const net of input.nets) {
    for (const pin of net.pins) {
      const [ref, num] = String(pin).split('.');
      if (!ref || num === undefined || num === '') continue;
      if (!netPinsByRef.has(ref)) netPinsByRef.set(ref, new Map());
      const byNum = netPinsByRef.get(ref)!;
      if (!byNum.has(num)) byNum.set(num, []);
      byNum.get(num)!.push(net.name);
    }
  }

  const pins: GraphPin[] = [];
  for (const c of input.components) {
    const component = components.find((x) => x.reference === c.ref)!;
    const { lib, name } = splitFootprint(c.footprint);
    const padNumbers = getFootprintPadNumbers(lib, name);
    const observed = netPinsByRef.get(c.ref) ?? new Map<string, string[]>();
    const numbers = padNumbers.length > 0 ? padNumbers : [...observed.keys()];
    if (numbers.length === 0) unknowns.push(`pins:${c.ref}:aucune broche resolue`);
    for (const num of numbers) {
      const netNames = observed.get(num) ?? [];
      const alphaName = /^[A-Za-z]+$/.test(num) ? num : null;
      const key = `${c.ref.toUpperCase()}.${String(num).toUpperCase()}`;
      const validated = input.validatedPins?.get(key);
      pins.push({
        pin_id: `pin:${projectId}:${c.ref}:${num}`,
        component_id: component.component_id,
        pin_number: num,
        pin_name: alphaName,
        electrical_type: null,
        functions: netNames.length ? netNames : null,
        voltage_limits: toGraphVoltage(validated?.voltage_limits),
        current_limits: toGraphCurrent(validated?.current_limits),
        source_references: input.ragContext ? ['rag_spec'] : (validated ? ['pins-validated.json'] : []),
        validation_status: validated?.validation_status ?? NEEDS_REVIEW,
      });
    }
  }
  for (const ref of netPinsByRef.keys()) {
    if (!input.components.some((c) => c.ref === ref)) unknowns.push(`nets:${ref}:composant absent du graphe`);
  }

  const nets: GraphNet[] = input.nets.map((n) => {
    const memberPinIds = n.pins
      .filter((p) => {
        const [ref, num] = String(p).split('.');
        return !!ref && num !== undefined && num !== '';
      })
      .map((p) => `pin:${projectId}:${p}`);
    return {
      net_id: `net:${projectId}:${n.name}`,
      net_name: n.name,
      net_type: inferNetType(n.name, n.type),
      member_pin_ids: memberPinIds,
      constraints: [],
      source_requirements: input.projectContext ? ['projectContext'] : [],
      origin: source,
      status: NEEDS_REVIEW,
    };
  });

  const constraints: GraphNetConstraint[] = (input.rules ?? []).map((rule, i) => {
    const m = rule.match(/<=\s*(\d+(?:\.\d+)?)\s*(mm|mil)/i);
    return {
      constraint_id: `constraint:${projectId}:${i}`,
      constraint_type: m ? 'HARD' : 'UNKNOWN',
      severity: null,
      target: rule.slice(0, 80),
      expected_value: m ? Number(m[1]) : null,
      unit: m ? m[2]!.toLowerCase() : null,
      source: 'DESIGN1.placement.rules',
      verification_method: null,
      status: NEEDS_REVIEW,
    };
  });

  if (input.projectContext === undefined || input.projectContext === null) {
    unknowns.push('projectContext:absent (CdcDocument.projectContextJson)');
  }
  if (!input.ragContext) unknowns.push('ragContext:absent');
  if (input.validatedPinsUnknowns?.length) unknowns.push(...input.validatedPinsUnknowns);

  return {
    projectId,
    generatedAt: new Date().toISOString(),
    components,
    pins,
    nets,
    constraints,
    unknowns,
  };
}
