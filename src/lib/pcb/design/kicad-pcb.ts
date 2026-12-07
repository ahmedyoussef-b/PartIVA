import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { Design1 } from './types';

function esc(s: string): string {
  return String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function uid(seed: string): string {
  // deterministic-ish short uid for stable output
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = ((h << 5) - h) + seed.charCodeAt(i) | 0;
  const hex = (n: number) => Math.abs(n).toString(16).padStart(8, '0').slice(0, 8);
  return `${hex(h)}-${hex(h * 31)}-${hex(h * 17)}-${hex(h * 13)}-${hex(h * 7)}${hex(h * 11)}`.slice(0, 36);
}

function padSizeForRef(ref: string): { w: number; h: number; drill: number } {
  if (/^U/i.test(ref)) return { w: 1.6, h: 0.6, drill: 0 }; // SMD-ish
  if (/^D/i.test(ref)) return { w: 1.6, h: 1.0, drill: 0 };
  if (/^J/i.test(ref)) return { w: 1.7, h: 1.7, drill: 1.0 };
  return { w: 1.5, h: 1.0, drill: 0 };
}

export async function generateKicadPcb(design: Design1): Promise<string> {
  const outDir = path.join(process.cwd(), 'data', 'pcb-boards', design.projectId.replace(/[^a-zA-Z0-9_-]/g, '_'));
  await fs.mkdir(outDir, { recursive: true });
  const outPath = path.join(outDir, `${design.projectId.replace(/[^a-zA-Z0-9_-]/g, '_')}.kicad_pcb`);

  const board = design.placement.board;
  const w = board.widthMm || 50;
  const h = board.heightMm || 50;
  const margin = 2;
  const x0 = 20, y0 = 20; // origin offset
  const x1 = x0 + w;
  const y1 = y0 + h;

  // Collect nets
  const netNames = Array.from(new Set(['', ...design.netlist.nets.map((n) => n.name || 'NET')]));
  const netIndex = new Map<string, number>();
  netNames.forEach((n, i) => netIndex.set(n, i));

  // Build pin->net mapping
  const pinNet = new Map<string, string>();
  for (const n of design.netlist.nets) {
    for (const p of n.pins) pinNet.set(String(p).toUpperCase(), n.name);
  }

  // Components footprints
  const fps: string[] = [];
  for (const comp of design.placement.components) {
    const ref = comp.ref;
    const netForPad = (padNum: string) => {
      const key1 = `${ref}.${padNum}`.toUpperCase();
      const key2 = `${ref}.${padNum === '1' ? 'A' : padNum === '2' ? 'K' : padNum}`.toUpperCase();
      return pinNet.get(key1) || pinNet.get(key2) || '';
    };
    const p1Net = netForPad('1');
    const p2Net = netForPad('2');
    const n1 = netIndex.get(p1Net) ?? 0;
    const n2 = netIndex.get(p2Net) ?? 0;
    const sz = padSizeForRef(ref);
    const x = x0 + (comp.xMm ?? 10);
    const y = y0 + (comp.yMm ?? 10);
    const rot = comp.rotationDeg ?? 0;
    const layer = comp.side === 'bottom' ? 'B.Cu' : 'F.Cu';
    const fpId = uid(`fp-${design.projectId}-${ref}`);

    fps.push(`  (footprint "PartIVA:${esc(ref)}" (layer "${layer}")
    (uuid "${fpId}")
    (at ${x.toFixed(3)} ${y.toFixed(3)} ${rot})
    (property "Reference" "${esc(ref)}" (at 0 -2 ${rot}) (layer "F.SilkS") (effects (font (size 1 1) (thickness 0.15))))
    (property "Value" "${esc(comp.name)}" (at 0 2 ${rot}) (layer "F.Fab") (effects (font (size 1 1) (thickness 0.15))))
    (fp_text reference "${esc(ref)}" (at 0 -2 ${rot}) (layer "F.SilkS") (effects (font (size 1 1) (thickness 0.15))))
    (fp_text value "${esc(comp.name)}" (at 0 2 ${rot}) (layer "F.Fab") (effects (font (size 1 1) (thickness 0.15))))
    (pad "1" smd rect (at -1.0 0 ${rot}) (size ${sz.w} ${sz.h}) (layers "F.Cu" "F.Paste" "F.Mask") (net ${n1} "${esc(p1Net)}"))
    (pad "2" smd rect (at 1.0 0 ${rot}) (size ${sz.w} ${sz.h}) (layers "F.Cu" "F.Paste" "F.Mask") (net ${n2} "${esc(p2Net)}"))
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
