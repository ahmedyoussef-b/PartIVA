import { promises as fs } from 'node:fs';
import path from 'node:path';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { exec } from 'node:child_process';
import { promisify } from 'node:util';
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
import { generateDsn } from './dsn';
import { applySesToKicadPcb } from './ses-import';
import { exportDsnWithPcbnew, importSesWithPcbnew, hasKicadPython } from './pcbnew-router';

const execAsync = promisify(exec);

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

async function runFreerouting(jarPath: string, dsnPath: string, sesPath: string): Promise<{ ok: boolean; detail: string }> {
  const checkSes = () => {
    const hasSes = existsSync(sesPath);
    const content = hasSes ? readFileSync(sesPath, 'utf8') : '';
    const hasRoutes = hasSes && (content.includes('(wire') || content.includes('(path'));
    return { hasSes, hasRoutes, size: content.length };
  };
  try {
    const cmd = `java -jar "${jarPath}" -de "${dsnPath}" -do "${sesPath}" -mp 100 -mt 1`;
    const { stdout, stderr } = await execAsync(cmd, { timeout: 180000, maxBuffer: 4 * 1024 * 1024 });
    const out = `${stdout}\n${stderr}`;
    const s = checkSes();
    if (s.hasSes && s.hasRoutes) return { ok: true, detail: `Freerouting OK (ses généré, pistes présentes, ${s.size} bytes).` };
    if (s.hasSes) return { ok: false, detail: `Freerouting a produit un SES sans pistes. ${out.slice(-300)}` };
    return { ok: false, detail: `Freerouting n'a pas produit de SES. ${out.slice(-300)}` };
  } catch (e: unknown) {
    const er = e as { stderr?: unknown; message?: unknown };
    const msg = er?.stderr || er?.message || String(e);
    const s = checkSes();
    if (s.hasSes && s.hasRoutes) return { ok: true, detail: `Freerouting terminé (ses généré malgré erreur process, ${s.size} bytes). ${String(msg).slice(-200)}` };
    if (s.hasSes) return { ok: false, detail: `Freerouting a produit un SES sans pistes. ${String(msg).slice(-300)}` };
    return { ok: false, detail: `Freerouting échec: ${String(msg).slice(-400)}` };
  }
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

  let realExport = false;
  let boardPath: string | null = null;
  let gerberZip: Buffer;
  const zipName = `${projectId}-gerber1.zip`;
  const zipPath = path.join(outDir, zipName);
  let routingMode: Gerber1['routing']['mode'] = 'not_run';
  let routingStatus: Gerber1['routing']['status'] = 'skipped';
  let routingDetail = 'Autoroutage non exécuté (MVP). Netlist/placement/BOM/CPL/DRC pré-export générés.';

  const freeroutingJar = await findFreeroutingJar();
  const kicadCli = await detectKicadCli();

  try {
    const project = await prisma.pcbProject.findUnique({ where: { id: projectId }, select: { kicadFilePath: true } });
    const raw = project?.kicadFilePath?.trim() || design.kicadPcbPath || '';
    if (raw) {
      const normalized = normalizeBoardPath(raw);
      const candidate = path.isAbsolute(normalized) ? normalized : path.join(process.cwd(), normalized);
      if (existsSync(candidate)) boardPath = candidate;
    }
  } catch {
    if (design.kicadPcbPath && existsSync(design.kicadPcbPath)) boardPath = design.kicadPcbPath;
  }

  // Attempt autorouting: prefer pcbnew DSN/SES bridge (exact geometry), fallback to manual DSN.
  let routedBoardPath: string | null = null;
  if (boardPath && freeroutingJar) {
    try {
      const dsnPath = path.join(outDir, `${projectId}.dsn`);
      const sesPath = path.join(outDir, `${projectId}.ses`);
      let dsnExported = false;
      if (hasKicadPython()) {
        const ex = await exportDsnWithPcbnew(boardPath, dsnPath);
        dsnExported = ex.ok;
        if (!ex.ok) {
          // fallback to manual DSN
          await fs.writeFile(dsnPath, generateDsn(design), 'utf8');
        }
      } else {
        await fs.writeFile(dsnPath, generateDsn(design), 'utf8');
      }
      const rr = await runFreerouting(freeroutingJar, dsnPath, sesPath);
      if (rr.ok) {
        if (hasKicadPython()) {
          const routedOut = boardPath.replace(/\.kicad_pcb$/i, '.routed.kicad_pcb');
          const imp = await importSesWithPcbnew(boardPath, sesPath, routedOut);
          if (imp.ok) {
            routedBoardPath = routedOut;
            routingMode = 'external_freerouting';
            routingStatus = 'ok';
            routingDetail = `Freerouting exécuté via pont pcbnew (DSN exact). ${imp.detail} ${rr.detail}`;
          } else {
            // fallback to manual SES apply
            const applied = await applySesToKicadPcb(boardPath, sesPath);
            routedBoardPath = applied.outPath;
            routingMode = 'external_freerouting';
            routingStatus = 'ok';
            routingDetail = `Freerouting exécuté (import SES fallback manuel). ${imp.detail} ${rr.detail}`;
          }
        } else {
          const applied = await applySesToKicadPcb(boardPath, sesPath);
          routedBoardPath = applied.outPath;
          routingMode = 'external_freerouting';
          routingStatus = 'ok';
          routingDetail = `Freerouting exécuté. SES appliqué: ${applied.segments} segments, ${applied.vias} vias. ${rr.detail}`;
        }
        routingDetail += dsnExported ? ' | DSN=pcbnew' : ' | DSN=manuel';
      } else {
        routingMode = 'external_freerouting';
        routingStatus = 'error';
        routingDetail = rr.detail;
      }
    } catch (e: unknown) {
      routingMode = 'external_freerouting';
      routingStatus = 'error';
      routingDetail = `Tentative Freerouting échouée: ${String((e as { message?: unknown })?.message || e).slice(0, 400)}`;
    }
  } else if (!boardPath) {
    routingDetail = `Aucun fichier .kicad_pcb. kicad-cli=${kicadCli ? 'oui' : 'non'}, freerouting=${freeroutingJar ? 'oui' : 'non'}, pcbnew=${hasKicadPython() ? 'oui' : 'non'}.`;
  } else if (!freeroutingJar) {
    routingDetail = `Board présent mais Freerouting jar introuvable. Export réel possible sans routage auto. pcbnew=${hasKicadPython() ? 'oui' : 'non'}.`;
  }

  const exportBoard = routedBoardPath || boardPath;
  if (exportBoard && kicadCli) {
    const fabDir = path.join(outDir, 'kicad-export');
    await fs.mkdir(fabDir, { recursive: true });
    const gerbers = await runKicadCli(['pcb', 'export', 'gerbers', '--output', `"${fabDir}"`, `"${exportBoard}"`]);
    const drill = await runKicadCli(['pcb', 'export', 'drill', '--output', `"${fabDir}"`, `"${exportBoard}"`]);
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
      if (routingStatus !== 'ok') {
        // keep routing status honest
        routingDetail += ` | Export KiCad réel depuis ${path.basename(exportBoard)} (gerbers=${gerbers.success}, drill=${drill.success}) sans routage auto confirmé.`;
      } else {
        routingDetail += ` | Export KiCad réel depuis ${path.basename(exportBoard)}.`;
      }
    } else {
      gerberZip = await generateGerberZip({ projectId, layers: ['F.Cu', 'B.Cu', 'F.SilkS', 'B.SilkS', 'F.Mask', 'B.Mask', 'Edge.Cuts'] });
      routingDetail += ` | Export kicad-cli échoué (gerber=${gerbers.stderr.slice(0,120)} drill=${drill.stderr.slice(0,120)}). Fallback placeholder.`;
    }
  } else {
    gerberZip = await generateGerberZip({ projectId, layers: ['F.Cu', 'B.Cu', 'F.SilkS', 'B.SilkS', 'F.Mask', 'B.Mask', 'Edge.Cuts'] });
    if (boardPath && !kicadCli) routingDetail += ' | kicad-cli indisponible. Fallback placeholder.';
  }

  await fs.writeFile(zipPath, gerberZip);
  await fs.writeFile(path.join(outDir, 'bom.csv'), bomCsv, 'utf8');
  await fs.writeFile(path.join(outDir, 'cpl.csv'), cplCsv, 'utf8');

  const checks = [
    { id: 'FAB-DRC-001', label: `Profil fabricant ${manufacturer} sélectionné`, status: 'pass' as const, detail: `Profil ${manufacturer} ${design.placement.board.layers} couches / ${design.placement.board.thicknessMm}mm.`, source: manufacturer },
    { id: 'FAB-DRC-002', label: 'Clearance/trace/drill (RAG fabricant)', status: (drcHits.length > 0 ? 'warning' : 'todo') as 'warning' | 'todo', detail: drcHits.length > 0 ? `Règles trouvées via RAG (${drcHits.length} sources). Vérifier valeurs exactes contre profil ${manufacturer}.` : 'Aucune règle RAG trouvée; vérification manuelle requise.', source: drcHits[0]?.document.title },
    { id: 'FAB-DRC-003', label: 'Net GND présent', status: (design.netlist.nets.some((n) => n.type === 'ground' || /gnd/i.test(n.name)) ? 'pass' : 'fail') as 'pass' | 'fail', detail: 'Nécessaire pour plan de masse/routage.' },
    { id: 'FAB-DRC-004', label: 'Net alimentation présent', status: (design.netlist.nets.some((n) => n.type === 'power' || /vcc|vdd|5v|3v3|vin/i.test(n.name)) ? 'pass' : 'fail') as 'pass' | 'fail', detail: 'Nécessaire pour distribution puissance.' },
    { id: 'FAB-ROUTE-001', label: 'Routage automatique', status: (routingStatus === 'ok' ? 'pass' : routingStatus === 'error' ? 'fail' : 'todo') as 'pass' | 'fail' | 'todo', detail: routingDetail, source: 'kicad-cli/freerouting' },
    { id: 'FAB-ROUTE-002', label: 'Impédance / paires différentielles (si applicable)', status: (routeHits.length > 0 ? 'warning' : 'todo') as 'warning' | 'todo', detail: routeHits.length > 0 ? "Règles d'impédance USB trouvées via RAG; à appliquer si signaux haute vitesse." : "Aucune règle d'impédance chargée.", source: routeHits[0]?.document.title },
    { id: 'FAB-EXPORT-001', label: 'Export Gerber réel (kicad-cli)', status: (realExport ? 'pass' : 'warning') as 'pass' | 'warning', detail: realExport ? `Export KiCad réel depuis ${exportBoard}` : 'Export placeholder (pas de .kicad_pcb routé / kicad-cli non utilisé).', source: 'kicad-cli' },
  ];
  const summary = {
    pass: checks.filter((c) => c.status === 'pass').length,
    fail: checks.filter((c) => c.status === 'fail').length,
    warning: checks.filter((c) => c.status === 'warning').length,
    todo: checks.filter((c) => c.status === 'todo').length,
  };

  const report = { projectId, manufacturer, generatedAt: new Date().toISOString(), designVersion: design.generatedAt, realExport, boardPath, routedBoardPath, kicadCli: !!kicadCli, freeroutingJar: !!freeroutingJar, routingStatus, routingDetail, checks, ragCitations };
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
