import type { Design1 } from '@/lib/pcb/design/types';

function uid(name: string) {
  return name.replace(/[^A-Za-z0-9_\-]/g, '_');
}

type Pad = { num: string; x: number; y: number; w: number; h: number; drill?: number; shape: 'rect' | 'circle' | 'oval' };

function padsFor(ref: string, name: string): Pad[] {
  const f = `${ref} ${name}`.toLowerCase();
  if (/ne555|555/.test(f) || /^u/i.test(ref)) {
    return [
      { num: '1', x: -3.81, y: -3.81, w: 1.6, h: 1.6, drill: 0.8, shape: 'oval' },
      { num: '2', x: -3.81, y: -1.27, w: 1.6, h: 1.6, drill: 0.8, shape: 'oval' },
      { num: '3', x: -3.81, y: 1.27, w: 1.6, h: 1.6, drill: 0.8, shape: 'oval' },
      { num: '4', x: -3.81, y: 3.81, w: 1.6, h: 1.6, drill: 0.8, shape: 'oval' },
      { num: '5', x: 3.81, y: 3.81, w: 1.6, h: 1.6, drill: 0.8, shape: 'oval' },
      { num: '6', x: 3.81, y: 1.27, w: 1.6, h: 1.6, drill: 0.8, shape: 'oval' },
      { num: '7', x: 3.81, y: -1.27, w: 1.6, h: 1.6, drill: 0.8, shape: 'oval' },
      { num: '8', x: 3.81, y: -3.81, w: 1.6, h: 1.6, drill: 0.8, shape: 'oval' },
    ];
  }
  if (/led/.test(f) || /^d/i.test(ref)) return [
    { num: '1', x: -1.27, y: 0, w: 1.8, h: 1.8, drill: 0.9, shape: 'rect' },
    { num: '2', x: 1.27, y: 0, w: 1.8, h: 1.8, drill: 0.9, shape: 'circle' },
  ];
  if (/conn|header|terminal|pinheader|bornier|^j/i.test(ref)) return [
    { num: '1', x: 0, y: 0, w: 1.7, h: 1.7, drill: 1.0, shape: 'rect' },
    { num: '2', x: 0, y: 2.54, w: 1.7, h: 1.7, drill: 1.0, shape: 'oval' },
  ];
  if (/cap|cond|^c/i.test(ref)) {
    const smd = /0603|0402|1206|0805/.test(f);
    if (smd) return [{ num: '1', x: -0.95, y: 0, w: 1.0, h: 1.4, drill: undefined, shape: 'rect' }, { num: '2', x: 0.95, y: 0, w: 1.0, h: 1.4, drill: undefined, shape: 'rect' }];
    return [
      { num: '1', x: -2.5, y: 0, w: 1.6, h: 1.6, drill: 0.8, shape: 'circle' },
      { num: '2', x: 2.5, y: 0, w: 1.6, h: 1.6, drill: 0.8, shape: 'circle' },
    ];
  }
  const smd = /0603|0402|1206|0805/.test(f);
  if (smd && /^r/i.test(ref)) return [{ num: '1', x: -0.95, y: 0, w: 1.0, h: 1.4, drill: undefined, shape: 'rect' }, { num: '2', x: 0.95, y: 0, w: 1.0, h: 1.4, drill: undefined, shape: 'rect' }];
  return [
    { num: '1', x: -5.08, y: 0, w: 1.6, h: 1.6, drill: 0.8, shape: 'circle' },
    { num: '2', x: 5.08, y: 0, w: 1.6, h: 1.6, drill: 0.8, shape: 'circle' },
  ];
}

function normalizePinName(ref: string, pin: string): string {
  const p = String(pin).trim().toUpperCase();
  const refU = ref.toUpperCase();
  // NE555 aliases
  if (/^U/.test(refU)) {
    const map: Record<string, string> = { GND: '1', TRIG: '2', TRIGGER: '2', OUT: '3', OUTPUT: '3', RESET: '4', VCC: '8', VDD: '8', DIS: '7', DISCH: '7', THR: '6', THRES: '6', THRESH: '6', CTRL: '5', CONT: '5', CV: '5' };
    if (map[p]) return map[p];
  }
  if (/^D/.test(refU)) {
    const map: Record<string, string> = { A: '2', ANODE: '2', K: '1', C: '1', CATHODE: '1', '+': '2', '-': '1' };
    if (map[p]) return map[p];
  }
  if (/^J/.test(refU)) {
    const map: Record<string, string> = { VCC: '1', VBUS: '1', VIN: '1', '+5V': '1', GND: '2', VSS: '2' };
    if (map[p]) return map[p];
  }
  // generic
  if (/^\d+$/.test(p)) return p;
  return p;
}

export function generateDsn(design: Design1): string {
  const board = design.placement.board;
  // resolution um 10 => 1 unit = 0.1um, so 1mm = 10000 units
  const scale = 10000;
  const w = (board.widthMm || 50) * scale;
  const h = (board.heightMm || 50) * scale;
  const ox = 20 * scale;
  const oy = 20 * scale;
  const comps = design.placement.components;

  // padstack definitions per unique shape/size
  const padstackMap = new Map<string, { id: string; w: number; h: number; shape: string; drill?: number }>();
  function padstackId(p: Pad): string {
    const shape = p.shape === 'circle' ? 'Round' : p.shape === 'oval' ? 'Oval' : 'Rect';
    const key = `${shape}_${p.w}_${p.h}_${p.drill ?? 0}`;
    if (!padstackMap.has(key)) {
      padstackMap.set(key, { id: `Pad_${uid(key)}`, w: p.w, h: p.h, shape: shape === 'Round' ? 'circle' : shape === 'Oval' ? 'oval' : 'rect', drill: p.drill });
    }
    return padstackMap.get(key)!.id;
  }

  const images = new Map<string, { id: string; pads: Pad[] }>();
  const placements: string[] = [];
  for (const c of comps) {
    const pads = padsFor(c.ref, c.name);
    const imgId = `IMG_${uid(c.ref)}`;
    images.set(imgId, { id: imgId, pads });
    for (const p of pads) padstackId(p);
    const x = (ox + (c.xMm ?? 10) * scale).toFixed(0);
    const y = (oy + (c.yMm ?? 10) * scale).toFixed(0);
    placements.push(`    (component "${imgId}"\n      (place "${uid(c.ref)}" ${x} ${y} front 0)\n    )`);
  }

  // images with pin positions
  const libraryImages: string[] = [];
  for (const img of images.values()) {
    const pinDefs = img.pads.map(p => {
      const ps = padstackId(p);
      const x = (p.x * scale).toFixed(0);
      const y = (p.y * scale).toFixed(0);
      return `      (pin ${ps} ${p.num} ${x} ${y})`;
    }).join('\n');
    libraryImages.push(`    (image "${img.id}"\n${pinDefs}\n    )`);
  }

  const padstacks: string[] = [];
  for (const ps of padstackMap.values()) {
    const wum = (ps.w * scale).toFixed(0);
    // For simplicity use circle/rect shapes in padstack
    if (ps.shape === 'circle') {
      padstacks.push(`    (padstack "${ps.id}"\n      (shape (circle F.Cu ${wum}))\n      (shape (circle B.Cu ${wum}))\n      (attach off)\n    )`);
    } else if (ps.shape === 'rect') {
      const hum = (ps.h * scale).toFixed(0);
      padstacks.push(`    (padstack "${ps.id}"\n      (shape (rect F.Cu -${Number(wum) / 2} -${Number(hum) / 2} ${Number(wum) / 2} ${Number(hum) / 2}))\n      (shape (rect B.Cu -${Number(wum) / 2} -${Number(hum) / 2} ${Number(wum) / 2} ${Number(hum) / 2}))\n      (attach off)\n    )`);
    } else {
      // oval approx as circle
      const max = Math.max(ps.w, ps.h);
      const mum = (max * scale).toFixed(0);
      padstacks.push(`    (padstack "${ps.id}"\n      (shape (circle F.Cu ${mum}))\n      (shape (circle B.Cu ${mum}))\n      (attach off)\n    )`);
    }
  }
  padstacks.push(`    (padstack "Via_0"\n      (shape (circle F.Cu 800))\n      (shape (circle B.Cu 800))\n      (attach off)\n    )`);

  // nets: resolve pin names to pad numbers
  const nets = design.netlist.nets.filter(n => n.pins.length > 0);
  const netDefs = nets.map(n => {
    const pins = n.pins.map(p => {
      const [refRaw, pinRaw] = String(p).split('.');
      const ref = uid(refRaw || '');
      const pin = normalizePinName(refRaw || '', pinRaw || '');
      return `${ref}-${pin}`;
    });
    // dedupe
    const uniqPins = Array.from(new Set(pins));
    return `    (net "${uid(n.name)}"\n      (pins ${uniqPins.join(' ')})\n    )`;
  }).join('\n');

  const classDef = `    (class default ${nets.map(n => `"${uid(n.name)}"`).join(' ')}\n      (circuit\n        (use_via "Via_0")\n      )\n      (rule (width 250) (clearance 200))\n    )`;

  return `(pcb "partiva.dsn"
  (parser
    (string_quote ")
    (space_in_quoted_tokens on)
    (host_cad "KiCad")
    (host_version "10.0")
  )
  (resolution um 10)
  (unit um)
  (structure
    (layer F.Cu (type signal) (property (index 0)))
    (layer B.Cu (type signal) (property (index 1)))
    (boundary
      (path pcb 0 ${ox} ${oy} ${ox + w} ${oy} ${ox + w} ${oy + h} ${ox} ${oy + h} ${ox} ${oy})
    )
    (via "Via_0")
    (rule (width 250) (clearance 200) (clearance 200 (type default_smd)))
  )
  (placement
${placements.join('\n')}
  )
  (library
${libraryImages.join('\n')}
${padstacks.join('\n')}
  )
  (network
${netDefs}
${classDef}
  )
  (wiring)
)`;
}
