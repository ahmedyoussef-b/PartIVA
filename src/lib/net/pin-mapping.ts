/**
 * Mapping sourcé symbole -> numéro de pad pour les composants dont la netlist
 * utilise des alias symboliques (ex: LED A/K) alors que l'empreinte KiCad
 * expose des numéros (1/2).
 *
 * Source (KiCad LED_THT convention, confirmée sur LED_THT:LED_D5.0mm.kicad_mod) :
 * - pad "1" rectangulaire (at 0 0) = cathode (K)
 * - pad "2" circulaire (at 2.54 0) = anode (A)
 * Réf: footprint KiCad 10.0 LED_THT.pretty/LED_D5.0mm.kicad_mod (pads 1=rect,2=circle).
 */

export interface PinAliasMapping {
  /** Alias symbolique (majuscule) -> numéro de pad footprint. */
  aliases: Record<string, string>;
  source: string;
}

// Table sourcée. Clé = préfixe de référence composant.
const LED_ALIAS: PinAliasMapping = {
  aliases: { K: '1', A: '2', CATHODE: '1', ANODE: '2' },
  source:
    'KiCad LED_THT convention (LED_D5.0mm.kicad_mod): pad 1 rect=cathode(K), pad 2 circle=anode(A)',
};

function mappingForRef(ref: string): PinAliasMapping | null {
  if (/^D\d/i.test(ref.trim())) return LED_ALIAS;
  return null;
}

/**
 * Normalise un identifiant de broche "REF.PIN" si un mapping sourcé existe.
 * Retourne { pin, mapped, source }.
 */
export function normalizePinAlias(pin: string): {
  pin: string;
  mapped: boolean;
  source: string | null;
} {
  const dot = pin.indexOf('.');
  if (dot <= 0) return { pin, mapped: false, source: null };
  const ref = pin.slice(0, dot);
  const name = pin.slice(dot + 1);
  const mapping = mappingForRef(ref);
  if (!mapping) return { pin, mapped: false, source: null };
  const normalized = mapping.aliases[name.toUpperCase()];
  if (!normalized) return { pin, mapped: false, source: null };
  return { pin: `${ref}.${normalized}`, mapped: true, source: mapping.source };
}

/** Normalise une liste de pins (conserve l'ordre, déduplique). */
export function normalizePinAliases(pins: string[]): {
  pins: string[];
  mappings: Array<{ from: string; to: string; source: string }>;
} {
  const out: string[] = [];
  const seen = new Set<string>();
  const seenMappings = new Set<string>();
  const mappings: Array<{ from: string; to: string; source: string }> = [];
  for (const p of pins) {
    const r = normalizePinAlias(p);
    if (r.mapped && r.source) {
      const key = `${p}->${r.pin}`;
      if (!seenMappings.has(key)) {
        seenMappings.add(key);
        mappings.push({ from: p, to: r.pin, source: r.source });
      }
    }
    if (!seen.has(r.pin)) {
      seen.add(r.pin);
      out.push(r.pin);
    }
  }
  return { pins: out, mappings };
}
