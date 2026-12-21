import type { RealPin } from '@/lib/pcb/simulation';

/**
 * Normalise les pins d'un PcbNet (Json DB) vers le format attendu par analyzeRealState.
 * Tolérant: null/undefined/shape invalide => [] (pas de throw).
 *
 * Shapes supportées:
 * - string[]: "REF.PIN" (ex: "U1.8") ou "REF-PIN" => { componentId, pinName }
 * - object[]: { componentId, pinName } (déjà normalisé)
 */
export function normalizeNetPins(raw: unknown): RealPin[] {
  if (!Array.isArray(raw)) return [];

  const out: RealPin[] = [];
  for (const item of raw) {
    if (typeof item === 'string') {
      const s = item.trim();
      if (!s) continue;
      const dot = s.indexOf('.');
      if (dot > 0 && dot < s.length - 1) {
        out.push({ componentId: s.slice(0, dot), pinName: s.slice(dot + 1) });
        continue;
      }
      const dash = s.indexOf('-');
      if (dash > 0 && dash < s.length - 1) {
        out.push({ componentId: s.slice(0, dash), pinName: s.slice(dash + 1) });
        continue;
      }
      // Fallback: pin non parsable mais présent => conserver comme identifiant brut.
      out.push({ componentId: s, pinName: '' });
      continue;
    }

    if (item && typeof item === 'object') {
      const obj = item as Record<string, unknown>;
      const componentId = typeof obj.componentId === 'string' ? obj.componentId.trim() : '';
      const pinName =
        typeof obj.pinName === 'string'
          ? obj.pinName.trim()
          : typeof obj.pin === 'string'
            ? obj.pin.trim()
            : typeof obj.pinNumber === 'string' || typeof obj.pinNumber === 'number'
              ? String(obj.pinNumber).trim()
              : '';
      if (componentId) {
        out.push({ componentId, pinName });
      }
    }
  }

  return out;
}
