import { promises as fs } from 'node:fs';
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

  // If an explicit KiCad footprint lib:name is provided, keep name but still provide pads heuristically.
  if (footprint && footprint.includes(':')) {
    const [lib, fname] = footprint.split(':', 2);
    if (lib && fname) {
      // fall through to type-based pad geometry below but preserve lib/name when recognizable
      // (handled by type branches returning matching lib/name where possible)
    }
  }

  if (/ne555|555/.test(f) || /^u/i.test(ref)) {
    const pads = [
      { num: '1', x: -3.81, y: -3.81 }, { num: '2', x: -3.81, y: -1.27 }, { num: '3', x: -3.81, y: 1.27 }, { num: '4', x: -3.81, y: 3.81 },
      { num: '5', x: 3.81, y: 3.81 }, { num: '6', x: 3.81, y: 1.27 }, { num: '7', x: 3.81, y: -1.27 }, { num: '8', x: 3.81, y: -3.81 },
    ].map(p => ({ ...p, w: 1.6, h: 1.6, drill: 0.8, shape: 'oval' as const }));
    return { lib: 'Package_DIP', name: 'DIP-8_W7.62mm', pads };
  }
  if (/led/.test(f) || /^d/i.test(ref)) {
    return { lib: 'LED_THT', name: 'LED_D5.0mm', pads: [
      { num: '1', x: -1.27, y: 0, w: 1.8, h: 1.8, drill: 0.9, shape: 'rect' },
      { num: '2', x: 1.27, y: 0, w: 1.8, h: 1.8, drill: 0.9, shape: 'circle' },
    ] };
  }
  if (/conn|header|terminal|pinheader|bornier|^j/i.test(ref)) {
    return { lib: 'Connector_PinHeader_2.54mm', name: 'PinHeader_1x02_P2.54mm_Vertical', pads: [
      { num: '1', x: 0, y: 0, w: 1.7, h: 1.7, drill: 1.0, shape: 'rect' },
      { num: '2', x: 0, y: 2.54, w: 1.7, h: 1.7, drill: 1.0, shape: 'oval' },
    ] };
  }
  if (/cap|cond|^c/i.test(ref)) {
    const smd = /0603|0402|1206|0805/.test(f);
    if (smd) return { lib: 'Capacitor_SMD', name: 'C_0805_2012Metric', pads: [{ num: '1', x: -0.95, y: 0, w: 1.0, h: 1.4, shape: 'rect' }, { num: '2', x: 0.95, y: 0, w: 1.0, h: 1.4, shape: 'rect' }] };
    return { lib: 'Capacitor_THT', name: 'C_Disc_D5.0mm_W2.5mm_P5.00mm', pads: [
      { num: '1', x: -2.5, y: 0, w: 1.6, h: 1.6, drill: 0.8, shape: 'circle' },
      { num: '2', x: 2.5, y: 0, w: 1.6, h: 1.6, drill: 0.8, shape: 'circle' },
    ] };
  }
  // resistor default
  if (/res|^r/i.test(ref)) {
    const smd = /0603|0402|1206|0805/.test(f);
    if (smd) return { lib: 'Resistor_SMD', name: 'R_0805_2012Metric', pads: [{ num: '1', x: -0.95, y: 0, w: 1.0, h: 1.4, shape: 'rect' }, { num: '2', x: 0.95, y: 0, w: 1.0, h: 1.4, shape: 'rect' }] };
    return { lib: 'Resistor_THT', name: 'R_Axial_DIN0207_L6.3mm_D2.5mm_P10.16mm_Horizontal', pads: [
      { num: '1', x: -5.08, y: 0, w: 1.6, h: 1.6, drill: 0.8, shape: 'circle' },
      { num: '2', x: 5.08, y: 0, w: 1.6, h: 1.6, drill: 0.8, shape: 'circle' },
    ] };
  }
  // generic 2-pin
  return { lib: 'Connector_PinHeader_2.54mm', name: 'PinHeader_1x02_P2.54mm_Vertical', pads: [
    { num: '1', x: 0, y: 0, w: 1.7, h: 1.7, drill: 1.0, shape: 'rect' },
    { num: '2', x: 0, y: 2.54, w: 1.7, h: 1.7, drill: 1.0, shape: 'oval' },
  ] };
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
    const fpId = uid(`fp-${design.projectId}-${ref}`);

    const pads = fp.pads.map((p) => {
      const key = `${ref}.${p.num}`.toUpperCase();
      const netName = pinNet.get(key) || '';
      const netNum = netIndex.get(netName) ?? 0;
      const padType = p.drill ? 'thru_hole' : 'smd';
      const layers = p.drill ? '"*.Cu" "*.Mask"' : `"F.Cu" "F.Paste" "F.Mask"`;
      const drill = p.drill ? ` (drill ${p.drill})` : '';
      const shape = p.shape || 'rect';
      return `    (pad "${p.num}" ${padType} ${shape} (at ${p.x.toFixed(3)} ${p.y.toFixed(3)} ${rot}) (size ${p.w} ${p.h})${drill} (layers ${layers}) (net ${netNum} "${esc(netName)}"))`;
    }).join('\n');

    fps.push(`  (footprint "${esc(fp.lib)}:${esc(fp.name)}" (layer "${layer}")
    (uuid "${fpId}")
    (at ${x.toFixed(3)} ${y.toFixed(3)} ${rot})
    (property "Reference" "${esc(ref)}" (at 0 -2 ${rot}) (layer "F.SilkS") (effects (font (size 1 1) (thickness 0.15))))
    (property "Value" "${esc(comp.name)}" (at 0 2 ${rot}) (layer "F.Fab") (effects (font (size 1 1) (thickness 0.15))))
    (fp_text reference "${esc(ref)}" (at 0 -2 ${rot}) (layer "F.SilkS") (effects (font (size 1 1) (thickness 0.15))))
    (fp_text value "${esc(comp.name)}" (at 0 2 ${rot}) (layer "F.Fab") (effects (font (size 1 1) (thickness 0.15))))
${pads}
  )`);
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
  (setup (pad_to_mask_clearance 0) (pcbplotparams (layerselection 0x00010fc_ffffffff)))
${netsS}
  (gr_rect (start ${x0} ${y0}) (end ${x1} ${y1}) (layer "Edge.Cuts") (width 0.1) (stroke (width 0.1) (type solid)))
${fps.join('\n')}
)
`;

  await fs.writeFile(outPath, boardS, 'utf8');
  return outPath;
}
