import { promises as fs } from 'node:fs';
import fsSync from 'node:fs';
import path from 'node:path';
import type { Design1 } from './types';

function esc(s: string): string {
  return String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function uid(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = ((h << 5) - h) + seed.charCodeAt(i) | 0;
  const hex = (n: number) => Math.abs(n).toString(16).padStart(8, '0').slice(0, 8);
  return `${hex(h)}-${hex(h * 31)}-${hex(h * 17)}-${hex(h * 13)}-${hex(h * 7)}${hex(h * 11)}`.slice(0, 36);
}

type FootprintDef = { lib: string; name: string; pads: Array<{ num: string; x: number; y: number; w: number; h: number; drill?: number; shape?: 'rect' | 'oval' | 'circle' }> };

function resolveFootprint(ref: string, name: string, footprint?: string): FootprintDef {
  const f = `${ref} ${name} ${footprint || ''}`.toLowerCase();
  if (/ne555|555/.test(f) || /^u/i.test(ref)) {
    // Real KiCad DIP-8_W7.62mm pad positions (origin at pin 1)
    const pads = [
      { num: '1', x: 0, y: 0, w: 1.6, h: 1.6, drill: 0.8, shape: 'rect' as const },
      { num: '2', x: 0, y: 2.54, w: 1.6, h: 1.6, drill: 0.8, shape: 'oval' as const },
      { num: '3', x: 0, y: 5.08, w: 1.6, h: 1.6, drill: 0.8, shape: 'oval' as const },
      { num: '4', x: 0, y: 7.62, w: 1.6, h: 1.6, drill: 0.8, shape: 'oval' as const },
      { num: '5', x: 7.62, y: 7.62, w: 1.6, h: 1.6, drill: 0.8, shape: 'oval' as const },
      { num: '6', x: 7.62, y: 5.08, w: 1.6, h: 1.6, drill: 0.8, shape: 'oval' as const },
      { num: '7', x: 7.62, y: 2.54, w: 1.6, h: 1.6, drill: 0.8, shape: 'oval' as const },
      { num: '8', x: 7.62, y: 0, w: 1.6, h: 1.6, drill: 0.8, shape: 'oval' as const },
    ];
    return { lib: 'Package_DIP', name: 'DIP-8_W7.62mm', pads };
  }
  if (/led/.test(f) || /^d/i.test(ref)) {
    // Real KiCad LED_D5.0mm
    return { lib: 'LED_THT', name: 'LED_D5.0mm', pads: [
      { num: '1', x: 0, y: 0, w: 1.8, h: 1.8, drill: 0.9, shape: 'rect' },
      { num: '2', x: 2.54, y: 0, w: 1.8, h: 1.8, drill: 0.9, shape: 'circle' },
    ] };
  }
  if (/conn|header|terminal|pinheader|bornier|^j/i.test(ref)) {
    // Real KiCad PinHeader_1x02_P2.54mm_Vertical
    return { lib: 'Connector_PinHeader_2.54mm', name: 'PinHeader_1x02_P2.54mm_Vertical', pads: [
      { num: '1', x: 0, y: 0, w: 1.7, h: 1.7, drill: 1.0, shape: 'rect' },
      { num: '2', x: 0, y: 2.54, w: 1.7, h: 1.7, drill: 1.0, shape: 'oval' },
    ] };
  }
  if (/cap|cond|^c/i.test(ref)) {
    // Real KiCad C_Disc_D5.0mm_W2.5mm_P5.00mm
    return { lib: 'Capacitor_THT', name: 'C_Disc_D5.0mm_W2.5mm_P5.00mm', pads: [
      { num: '1', x: 0, y: 0, w: 1.6, h: 1.6, drill: 0.8, shape: 'circle' },
      { num: '2', x: 5.0, y: 0, w: 1.6, h: 1.6, drill: 0.8, shape: 'circle' },
    ] };
  }
  // Real KiCad R_Axial_DIN0207_L6.3mm_D2.5mm_P10.16mm_Horizontal
  return { lib: 'Resistor_THT', name: 'R_Axial_DIN0207_L6.3mm_D2.5mm_P10.16mm_Horizontal', pads: [
    { num: '1', x: 0, y: 0, w: 1.6, h: 1.6, drill: 0.8, shape: 'circle' },
    { num: '2', x: 10.16, y: 0, w: 1.6, h: 1.6, drill: 0.8, shape: 'oval' },
  ] };
}

const FOOTPRINT_DIR = path.join(process.cwd(), 'src', 'lib', 'pcb', 'footprints');

function loadFootprintTemplate(lib: string, name: string): string | null {
  const p = path.join(FOOTPRINT_DIR, `${name}.kicad_mod`);
  try { return fsSync.readFileSync(p, 'utf8'); } catch { return null; }
}

function injectPadNet(src: string, padNum: string, netNum: number, netName: string): string {
  // Find pad "N" and insert (net ...) before the closing paren of that pad block
  const padRe = new RegExp(`\\(pad\\s+\"${padNum.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\$&')}\"`, 'm');
  const m = padRe.exec(src);
  if (!m) return src;
  const i = m.index;
  // find the opening paren of this pad
  let depth = 0;
  let start = -1;
  for (let k = i; k < src.length; k++) {
    const ch = src[k];
    if (ch === '(') { if (depth === 0) start = k; depth++; }
    else if (ch === ')') {
      depth--;
      if (depth === 0 && start !== -1) {
        // insert net before this closing paren
        const netStr = `\n\t\t(net ${netNum} "${esc(netName)}")`;
        // avoid duplicate
        const block = src.slice(start, k);
        if (/\(net\s+\d+/.test(block)) return src; // already has net
        return src.slice(0, k) + netStr + src.slice(k);
      }
    }
  }
  return src;
}

function buildFootprintInstance(params: {
  ref: string; value: string; lib: string; name: string;
  x: number; y: number; rot: number; layer: string;
  pads: Array<{ num: string; netNum: number; netName: string }>;
  projectId: string;
}): string {
  const template = loadFootprintTemplate(params.lib, params.name);
  const fid = uid(`fp-${params.projectId}-${params.ref}-${params.x}-${params.y}`);
  if (template) {
    let s = template.trim();
    // Replace footprint name
    s = s.replace(/^\(footprint\s+"[^"]+"/, `(footprint "${params.lib}:${params.name}"`);
    // Insert top-level at/uuid after layer line (library .kicad_mod has no footprint-level at)
    if (!/\n\t\(at\s+[-\d.]+\s+[-\d.]+(?:\s+[-\d.]+)?\)/.test(s)) {
      s = s.replace(/(\(layer\s+"[^"]+"\))/, `$1\n\t(at ${params.x.toFixed(3)} ${params.y.toFixed(3)} ${params.rot})\n\t(uuid "${fid}")`);
    } else {
      // already has top-level-ish at; replace only the one immediately after layer
      s = s.replace(/(\(layer\s+"[^"]+"\)\s*\n\s*)\(at\s+[-\d.]+\s+[-\d.]+(?:\s+[-\d.]+)?\)/, `$1(at ${params.x.toFixed(3)} ${params.y.toFixed(3)} ${params.rot})`);
      if (!s.includes('(uuid ')) {
        s = s.replace(/(\n\s*\(at\s+[^\)]+\))/, `$1\n\t(uuid "${fid}")`);
      }
    }
    // Update Reference / Value properties
    s = s.replace(/(\(property\s+"Reference"\s+")[^"]*(")/, `$1${esc(params.ref)}$2`);
    s = s.replace(/(\(property\s+"Value"\s+")[^"]*(")/, `$1${esc(params.value)}$2`);
    // Update fp_text reference/value if present
    s = s.replace(/(\(fp_text\s+reference\s+")[^"]*(")/, `$1${esc(params.ref)}$2`);
    s = s.replace(/(\(fp_text\s+value\s+")[^"]*(")/, `$1${esc(params.value)}$2`);
    // Assign nets to pads
    for (const p of params.pads) {
      s = injectPadNet(s, p.num, p.netNum, p.netName);
    }
    return '  ' + s;
  }

  // Fallback: simple generic footprint (should be rare)
  const pads = params.pads.map((p) => `    (pad "${p.num}" smd rect (at 0 0) (size 1 1) (layers "F.Cu" "F.Paste" "F.Mask") (net ${p.netNum} "${esc(p.netName)}"))`).join('\n');
  return `  (footprint "${params.lib}:${params.name}" (layer "${params.layer}")\n    (uuid "${fid}")\n    (at ${params.x.toFixed(3)} ${params.y.toFixed(3)} ${params.rot})\n    (property "Reference" "${esc(params.ref)}" (at 0 -2 0) (layer "F.SilkS") (effects (font (size 1 1) (thickness 0.15))))\n    (property "Value" "${esc(params.value)}" (at 0 2 0) (layer "F.Fab") (effects (font (size 1 1) (thickness 0.15))))\n${pads}\n  )`;
}

export async function generateKicadPcb(design: Design1): Promise<string> {
  const outDir = path.join(process.cwd(), 'data', 'pcb-boards', design.projectId.replace(/[^a-zA-Z0-9_-]/g, '_'));
  await fs.mkdir(outDir, { recursive: true });
  const outPath = path.join(outDir, `${design.projectId.replace(/[^a-zA-Z0-9_-]/g, '_')}.kicad_pcb`);

  const board = design.placement.board;
  const w = board.widthMm || 50;
  const h = board.heightMm || 50;
  const x0 = 20, y0 = 20;
  const x1 = x0 + w;
  const y1 = y0 + h;

  const netNames = Array.from(new Set(['', ...design.netlist.nets.map((n) => n.name || 'NET')]));
  const netIndex = new Map<string, number>();
  netNames.forEach((n, i) => netIndex.set(n, i));

  const pinNet = new Map<string, string>();
  for (const n of design.netlist.nets) {
    for (const p of n.pins) pinNet.set(String(p).toUpperCase(), n.name);
  }

  const fps: string[] = [];
  for (const comp of design.placement.components) {
    const ref = comp.ref;
    const fp = resolveFootprint(ref, comp.name, comp.name);
    const x = x0 + (comp.xMm ?? 10);
    const y = y0 + (comp.yMm ?? 10);
    const rot = comp.rotationDeg ?? 0;
    const layer = comp.side === 'bottom' ? 'B.Cu' : 'F.Cu';

    const pads = fp.pads.map((p) => {
      const key = `${ref}.${p.num}`.toUpperCase();
      const netName = pinNet.get(key) || '';
      const netNum = netIndex.get(netName) ?? 0;
      return { num: p.num, netNum, netName };
    });

    fps.push(buildFootprintInstance({
      ref,
      value: comp.name,
      lib: fp.lib,
      name: fp.name,
      x, y, rot, layer,
      pads,
      projectId: design.projectId,
    }));
  }

  const netsS = netNames.map((n, i) => `  (net ${i} "${esc(n)}")`).join('\n');

  const boardS = `(kicad_pcb (version 20240108) (generator "PartIVA") (generator_version "1.0")
  (general (thickness ${board.thicknessMm || 1.6}) (legacy_teardrops no))
  (paper "A4")
  (layers
    (0 "F.Cu" signal)
    (31 "B.Cu" signal)
    (44 "Edge.Cuts" user)
    (49 "F.Fab" user)
    (51 "B.Fab" user)
    (37 "F.SilkS" user "F.Silkscreen")
    (39 "B.SilkS" user "B.Silkscreen")
    (35 "F.Paste" user)
    (33 "B.Paste" user)
    (39 "B.Mask" user)
    (1 "F.Mask" user)
  )
  (setup (pad_to_mask_clearance 0.15) (solder_mask_min_width 0.1) (pcbplotparams (layerselection 0x00010fc_ffffffff)))
${netsS}
  (gr_rect (start ${x0} ${y0}) (end ${x1} ${y1}) (layer "Edge.Cuts") (width 0.1) (stroke (width 0.1) (type solid)))
${fps.join('\n')}
)
`;

  await fs.writeFile(outPath, boardS, 'utf8');
  return outPath;
}
