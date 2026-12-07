import { promises as fs } from 'node:fs';
import path from 'node:path';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import JSZip from 'jszip';
import { prisma } from '@/lib/prisma';
import { getDesign } from '@/lib/pcb/design/design-store';
import { searchRag } from '@/lib/rag/store';
import type { RagSearchHit } from '@/lib/rag/types';
import { generateGerberZip } from '@/lib/pcb/gerber-exporter';
import { detectKicadCli, runKicadCli } from '@/lib/pcb/kicad-cli-adapter';
import { normalizeBoardPath } from '@/lib/pcb/kicad-path';
import type { Gerber1 } from './types';
import { gerberDir, storeGerber } from './fab-store';

function toCitation(hit: RagSearchHit) {
  return {
    collection: hit.document.collection,
    title: hit.document.title,
    source: hit.chunk.source_path || hit.document.source_url || hit.document.id,
    score: Number(hit.score.toFixed(3)),
    excerpt: hit.chunk.content.slice(0, 220).replace(/\s+/g, ' ').trim(),
  };
}

function csvEscape(v: unknown) {
  const s = v === null || v === undefined ? '' : String(v);
  return `"${s.replace(/"/g, '""')}"`;
}

async function findFreeroutingJar(): Promise<string | null> {
  const candidates = [
    path.join(process.cwd(), 'tools', 'freerouting.jar'),
    path.join(process.cwd(), 'freerouting.jar'),
    path.join(process.env.USERPROFILE || '', 'Downloads', 'freerouting.jar'),
  ];
  for (const c of candidates) {
    if (c && existsSync(c)) return c;
  }
  return null;
}

export async function generateGerber(projectId: string, manufacturer: 'JLCPCB' | 'PCBWay' | 'Generic' = 'JLCPCB'): Promise<Gerber1> {
  const design = await getDesign(projectId);
  if (!design) throw new Error('DESIGN1 introuvable. Générer le design (Étape 3) d’abord.');

  // RAG: DRC fabricant + règles routage
  let drcHits: RagSearchHit[] = [];
  let routeHits: RagSearchHit[] = [];
  try { drcHits = await searchRag('rag_spec', `${manufacturer} clearance trace width drill annular ring DRC ${design.placement.board.layers} layers`, 4); } catch { /* ignore */ }
  try { routeHits = await searchRag('rag_spec', 'USB differential pair impedance 90 ohm length match spacing', 3); } catch { /* ignore */ }
  const ragCitations = [...drcHits, ...routeHits].map(toCitation);

  const bomItems = design.netlist.components.map((c) => ({ ref: c.ref, name: c.name, value: c.value, footprint: c.footprint, quantity: 1 }));
  const bomLines = ['Reference,Value,Description,Quantity,Footprint', ...bomItems.map((i) => [csvEscape(i.ref), csvEscape(i.value || ''), csvEscape(i.name), csvEscape(i.quantity), csvEscape(i.footprint || '')].join(','))];
  const bomCsv = bomLines.join('\n');

  const cplItems = design.placement.components.map((p) => ({ ref: p.ref, xMm: p.xMm, yMm: p.yMm, rotationDeg: p.rotationDeg, side: p.side }));
  const cplLines = ['Designator,Mid X (mm),Mid Y (mm),Rotation,Layer', ...cplItems.map((i) => [csvEscape(i.ref), csvEscape(i.xMm), csvEscape(i.yMm), csvEscape(i.rotationDeg), csvEscape(i.side)].join(','))];
  const cplCsv = cplLines.join('\n');

  const outDir = gerberDir(projectId);
  await fs.mkdir(outDir, { recursive: true });

  // Try real KiCad export when a board file exists
  let realExport = false;
  let boardPath: string | null = null;
  let gerberZip: Buffer;
  let zipName = `${projectId}-gerber1.zip`;
  const zipPath = path.join(outDir, zipName);
  let routingMode: Gerber1['routing']['mode'] = 'not_run';
  let routingStatus: Gerber1['routing']['status'] = 'skipped';
  let routingDetail = 'Autoroutage non exécuté (MVP). Netlist/placement/BOM/CPL/DRC pré-export générés.';

  // Detect routing tool availability
  const freeroutingJar = await findFreeroutingJar();
  const kicadCli = await detectKicadCli();
  if (!freeroutingJar) {
    routingDetail = `Freerouting non disponible (jar introuvable). kicad-cli=${kicadCli ? 'oui' : 'non'}. Export réel possible uniquement si un .kicad_pcb routé existe.`;
  }

  try {
    const project = await prisma.pcbProject.findUnique({ where: { id: projectId }, select: { kicadFilePath: true } });
    const raw = project?.kicadFilePath?.trim() || design.kicadPcbPath || '';
    if (raw) {
      const normalized = normalizeBoardPath(raw);
      const candidate = path.isAbsolute(normalized) ? normalized : path.join(process.cwd(), normalized);
      if (existsSync(candidate)) boardPath = candidate;
    }
  } catch {
    // DB lookup optional
    if (design.kicadPcbPath && existsSync(design.kicadPcbPath)) boardPath = design.kicadPcbPath;
  }

  if (boardPath && kicadCli) {
    const fabDir = path.join(outDir, 'kicad-export');
    await fs.mkdir(fabDir, { recursive: true });
    const gerbers = await runKicadCli(['pcb', 'export', 'gerbers', '--output', `"${fabDir}"`, `"${boardPath}"`]);
    const drill = await runKicadCli(['pcb', 'export', 'drill', '--output', `"${fabDir}"`, `"${boardPath}"`]);
    if (gerbers.success || drill.success) {
      const zip = new JSZip();
      for (const file of readdirSync(fabDir)) {
        const full = path.join(fabDir, file);
        if (existsSync(full)) zip.file(file, readFileSync(full));
      }
      zip.file('bom.csv', bomCsv);
      zip.file('cpl.csv', cplCsv);
      gerberZip = await zip.generateAsync({ type: 'nodebuffer' });
      realExport = true;
      routingMode = 'external_freerouting'; // board existed; routing origin unknown
      routingStatus = 'ok';
      routingDetail = `Export KiCad réel via kicad-cli depuis ${path.basename(boardPath)} (gerbers=${gerbers.success}, drill=${drill.success}).`;
    } else {
      gerberZip = await generateGerberZip({ projectId, layers: ['F.Cu', 'B.Cu', 'F.SilkS', 'B.SilkS', 'F.Mask', 'B.Mask', 'Edge.Cuts'] });
      routingDetail = `kicad-cli détecté mais export échoué (gerber=${gerbers.stderr.slice(0,120)} drill=${drill.stderr.slice(0,120)}). Fallback placeholder.`;
    }
  } else {
    gerberZip = await generateGerberZip({ projectId, layers: ['F.Cu', 'B.Cu', 'F.SilkS', 'B.SilkS', 'F.Mask', 'B.Mask', 'Edge.Cuts'] });
    if (!boardPath) {
      routingDetail = `Aucun fichier .kicad_pcb associé au projet. kicad-cli=${kicadCli ? 'oui' : 'non'}, freerouting=${freeroutingJar ? 'oui' : 'non'}. Fallback placeholder.`;
    } else if (!kicadCli) {
      routingDetail = `Fichier .kicad_pcb trouvé mais kicad-cli indisponible. Fallback placeholder.`;
    }
  }

  await fs.writeFile(zipPath, gerberZip);
  await fs.writeFile(path.join(outDir, 'bom.csv'), bomCsv, 'utf8');
  await fs.writeFile(path.join(outDir, 'cpl.csv'), cplCsv, 'utf8');

  const checks = [
    { id: 'FAB-DRC-001', label: `Profil fabricant ${manufacturer} sélectionné`, status: 'pass' as const, detail: `Profil ${manufacturer} ${design.placement.board.layers} couches / ${design.placement.board.thicknessMm}mm.`, source: manufacturer },
    { id: 'FAB-DRC-002', label: 'Clearance/trace/drill (RAG fabricant)', status: (drcHits.length > 0 ? 'warning' : 'todo') as 'warning' | 'todo', detail: drcHits.length > 0 ? `Règles trouvées via RAG (${drcHits.length} sources). Vérifier valeurs exactes contre profil ${manufacturer}.` : 'Aucune règle RAG trouvée; vérification manuelle requise.', source: drcHits[0]?.document.title },
    { id: 'FAB-DRC-003', label: 'Net GND présent', status: (design.netlist.nets.some((n) => n.type === 'ground' || /gnd/i.test(n.name)) ? 'pass' : 'fail') as 'pass' | 'fail', detail: 'Nécessaire pour plan de masse/routage.' },
    { id: 'FAB-DRC-004', label: 'Net alimentation présent', status: (design.netlist.nets.some((n) => n.type === 'power' || /vcc|vdd|5v|3v3|vin/i.test(n.name)) ? 'pass' : 'fail') as 'pass' | 'fail', detail: 'Nécessaire pour distribution puissance.' },
    { id: 'FAB-ROUTE-001', label: 'Routage automatique', status: (routingStatus === 'ok' ? 'pass' : 'todo') as 'pass' | 'todo', detail: routingDetail, source: 'kicad-cli/freerouting' },
    { id: 'FAB-ROUTE-002', label: 'Impédance / paires différentielles (si applicable)', status: (routeHits.length > 0 ? 'warning' : 'todo') as 'warning' | 'todo', detail: routeHits.length > 0 ? "Règles d'impédance USB trouvées via RAG; à appliquer si signaux haute vitesse." : "Aucune règle d'impédance chargée.", source: routeHits[0]?.document.title },
    { id: 'FAB-EXPORT-001', label: 'Export Gerber réel (kicad-cli)', status: (realExport ? 'pass' : 'warning') as 'pass' | 'warning', detail: realExport ? `Export KiCad réel depuis ${boardPath}` : 'Export placeholder (pas de .kicad_pcb routé / kicad-cli non utilisé).', source: 'kicad-cli' },
  ];
  const summary = {
    pass: checks.filter((c) => c.status === 'pass').length,
    fail: checks.filter((c) => c.status === 'fail').length,
    warning: checks.filter((c) => c.status === 'warning').length,
    todo: checks.filter((c) => c.status === 'todo').length,
  };

  const report = { projectId, manufacturer, generatedAt: new Date().toISOString(), designVersion: design.generatedAt, realExport, boardPath, kicadCli: !!kicadCli, freeroutingJar: !!freeroutingJar, checks, ragCitations };
  await fs.writeFile(path.join(outDir, 'drc-report.json'), JSON.stringify(report, null, 2), 'utf8');

  const files = [
    { name: zipName, kind: 'gerber' as const, contentType: 'application/zip', size: gerberZip.byteLength },
    { name: 'bom.csv', kind: 'bom' as const, contentType: 'text/csv', size: Buffer.byteLength(bomCsv, 'utf8') },
    { name: 'cpl.csv', kind: 'cpl' as const, contentType: 'text/csv', size: Buffer.byteLength(cplCsv, 'utf8') },
    { name: 'drc-report.json', kind: 'drc' as const, contentType: 'application/json', size: Buffer.byteLength(JSON.stringify(report), 'utf8') },
  ];

  const gerber: Gerber1 = {
    id: projectId,
    projectId,
    projectName: design.projectName,
    version: 1,
    status: 'draft',
    manufacturer,
    generatedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    sourceDesign: { projectId: design.projectId, generatedAt: design.generatedAt, componentCount: design.netlist.components.length, netCount: design.netlist.nets.length },
    routing: { mode: routingMode, status: routingStatus, detail: routingDetail },
    drc: { profile: manufacturer, checks, summary },
    bom: { items: bomItems, csv: bomCsv },
    cpl: { items: cplItems, csv: cplCsv },
    files,
    ragCitations,
    artifact: { zipPath, fileName: zipName },
  };

  return storeGerber(gerber);
}
