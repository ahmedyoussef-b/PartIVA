// D-MGF-MOVE-EMPREINTE-BBOX — résolveur unifié dimensions footprint.
import { getFootprintSize } from './kicad-footprints';

const DEFAULT_SIZE = { widthMm: 2, heightMm: 2 };

/** Estime la taille (largeur x hauteur) d'un composant a partir de son footprint. */
export function estimateFootprintSize(footprint?: string): { widthMm: number; heightMm: number } {
  const fp = (footprint ?? '').trim().toLowerCase();
  if (!fp) return DEFAULT_SIZE;
  if (fp.includes('package_dip:dip-') || /\bdip-\d/.test(fp)) return { widthMm: 10, heightMm: 5 };
  if (fp.includes('package_so:soic-') || fp.includes('soic-')) return { widthMm: 6, heightMm: 4 };
  if (fp.includes('resistor_smd:r_0603') || fp.includes('r_0603')) return { widthMm: 1.6, heightMm: 0.8 };
  if (fp.includes('capacitor_smd:c_0603') || fp.includes('c_0603')) return { widthMm: 1.6, heightMm: 0.8 };
  // THT connus (projet) — dimensions derivees des noms KiCad/empreintes.
  if (fp.includes('c_disc') || /disc.*d5\.0.*w2\.5.*p5/.test(fp) || /d5\.0mm_w2\.5mm_p5\.00mm/.test(fp)) {
    return { widthMm: 5.2, heightMm: 5.2 }; // D5.0mm + marge
  }
  if (fp.includes('r_axial') || /din0207/.test(fp)) {
    return { widthMm: 11.8, heightMm: 2.7 }; // L6.3mm body + leads/pads marge
  }
  if (fp.includes('pinheader_1x02') || /pin_header_1x02/.test(fp)) {
    return { widthMm: 2.54, heightMm: 5.08 };
  }
  if (fp.startsWith('connector')) return { widthMm: 10, heightMm: 5 };
  return DEFAULT_SIZE;
}

export interface FootprintSizeResult {
  widthMm: number;
  heightMm: number;
  source: 'real' | 'heuristic';
}

function parseLibName(footprint: string | undefined): { libName: string; footprintName: string } | null {
  if (!footprint) return null;
  const idx = footprint.indexOf(':');
  if (idx <= 0 || idx >= footprint.length - 1) return null;
  return { libName: footprint.slice(0, idx), footprintName: footprint.slice(idx + 1) };
}

export function resolveFootprintSize(
  footprint: string | undefined,
  opts: { useReal?: boolean; footprintsRoot?: string } = {},
): FootprintSizeResult {
  const heuristic = estimateFootprintSize(footprint);
  if (opts.useReal === false) return { ...heuristic, source: 'heuristic' };
  const parsed = parseLibName(footprint);
  if (!parsed) return { ...heuristic, source: 'heuristic' };
  try {
    const real = getFootprintSize(parsed.libName, parsed.footprintName, opts.footprintsRoot);
    if (real) return { ...real, source: 'real' };
  } catch {
    // best-effort : fallback heuristique
  }
  return { ...heuristic, source: 'heuristic' };
}
