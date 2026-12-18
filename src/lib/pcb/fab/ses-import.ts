import { promises as fs } from 'node:fs';

type NetIndex = Map<string, number>;

function detectScale(ses: string): number {
  // (resolution um 10) => 10 units per um => 10000 units per mm
  const m = ses.match(/\(resolution\s+(um|mm|mil|inch)\s+(\d+)\)/i);
  if (!m) return 10000;
  const unit = (m[1] || 'um').toLowerCase();
  const n = Number(m[2] || '10');
  if (unit === 'um') return n * 1000; // n units per um => n*1000 per mm
  if (unit === 'mm') return n;
  if (unit === 'mil') return n / 39.37;
  if (unit === 'inch') return n / 25.4;
  return 10000;
}

function parsePoints(tokens: string[], scale: number): Array<{x:number;y:number}> {
  const nums = tokens.map(Number).filter(n => Number.isFinite(n));
  const pts: Array<{x:number;y:number}> = [];
  for (let i = 0; i + 1 < nums.length; i += 2) {
    const x = nums[i];
    const y = nums[i + 1];
    if (x === undefined || y === undefined) continue;
    pts.push({ x: x / scale, y: y / scale });
  }
  return pts;
}

export async function applySesToKicadPcb(kicadPcbPath: string, sesPath: string): Promise<{ segments: number; vias: number; outPath: string }> {
  const pcb = await fs.readFile(kicadPcbPath, 'utf8');
  const ses = await fs.readFile(sesPath, 'utf8');
  const scale = detectScale(ses);

  const netIndex: NetIndex = new Map();
  const netRe = /\(net\s+(\d+)\s+"([^"]*)"\)/g;
  let m: RegExpExecArray | null;
  while ((m = netRe.exec(pcb))) {
    const id = m[1];
    const name = m[2];
    if (id !== undefined && name !== undefined) netIndex.set(name, Number(id));
  }

  const segments: string[] = [];
  const vias: string[] = [];

  const netStarts: number[] = [];
  for (let i = 0; i < ses.length; i++) { if (ses.slice(i, i + 5) === '(net ') netStarts.push(i); }
  for (let ni = 0; ni < netStarts.length; ni++) {
    const start = netStarts[ni];
    if (start === undefined) continue;
    const end = ni + 1 < netStarts.length ? (netStarts[ni + 1] ?? ses.length) : ses.length;
    const block = ses.slice(start, end);
    const nameM = block.match(/^\(net\s+"?([^"\s\)]+)"?/);
    if (!nameM || !nameM[1]) continue;
    const netName = nameM[1];
    const netId = netIndex.get(netName) ?? 0;
    if (!netId) continue;

    const pathRe = /\(path\s+([^\s\)]+)\s+(\d+)([\s\d-]+)\)/g;
    let pm: RegExpExecArray | null;
    while ((pm = pathRe.exec(block))) {
      const layer = pm[1] ?? 'F.Cu';
      const widthMm = (Number(pm[2] ?? '250') / 1000);
      const pts = parsePoints((pm[3] ?? '').trim().split(/\s+/), scale);
      for (let k = 0; k + 1 < pts.length; k++) {
        const a = pts[k];
        const b = pts[k + 1];
        if (!a || !b) continue;
        segments.push(`  (segment (start ${a.x.toFixed(3)} ${a.y.toFixed(3)}) (end ${b.x.toFixed(3)} ${b.y.toFixed(3)}) (width ${widthMm.toFixed(3)}) (layer "${layer}") (net ${netId}))`);
      }
    }
    const viaRe = /\(via\s+"?[^"\s\)]+"?\s+(-?\d+)\s+(-?\d+)(?:\s|\))/g;
    let vm: RegExpExecArray | null;
    while ((vm = viaRe.exec(block))) {
      const x = (Number(vm[1]) / scale).toFixed(3);
      const y = (Number(vm[2]) / scale).toFixed(3);
      vias.push(`  (via (at ${x} ${y}) (size 0.8) (drill 0.4) (layers "F.Cu" "B.Cu") (net ${netId}))`);
    }
  }

  if (segments.length === 0 && vias.length === 0) {
    return { segments: 0, vias: 0, outPath: kicadPcbPath };
  }
  const insertion = '\n' + segments.join('\n') + (segments.length && vias.length ? '\n' : '') + vias.join('\n') + '\n';
  const out = pcb.endsWith(')\n') ? pcb.slice(0, -2) + insertion + ')\n' : pcb.slice(0, pcb.lastIndexOf(')')) + insertion + ')\n';
  const outPath = kicadPcbPath.replace(/\.kicad_pcb$/i, '.routed.kicad_pcb');
  await fs.writeFile(outPath, out, 'utf8');
  return { segments: segments.length, vias: vias.length, outPath };
}
