import { prisma } from '@/lib/prisma';
import { callGroq, hasLlmProvider } from '@/lib/ai/groq-client';
import { buildRagContext, searchRag } from '@/lib/rag/store';
import type { RagSearchHit } from '@/lib/rag/types';
import type { Design1, DesignComponentPlacement, DesignNetDef, DesignRuleCheck, DesignSimulation, DesignSourceCitation } from './types';
import { storeDesign } from './design-store';
import { generateKicadPcb } from './kicad-pcb';
import { enrichNetlist, loadValidatedPins } from '@/lib/rag/electrical-knowledge-integrate';

type PcbProjectWithRelations = {
  id: string;
  name: string;
  description: string | null;
  initialDescription: string | null;
  status: string;
  requirements: Array<{ category: string; key: string; value: string; status: string }>;
  components: Array<{ id: string; reference: string; name: string; footprint: string | null; symbol: string | null; properties: unknown; positionX: number | null; positionY: number | null; rotation: number | null }>;
  nets: Array<{ name: string; pins: unknown; status: string; source: string }>;
};

function toCitation(hit: RagSearchHit): DesignSourceCitation {
  return {
    collection: hit.document.collection,
    title: hit.document.title,
    source: hit.chunk.source_path || hit.document.source_url || hit.document.id,
    score: Number(hit.score.toFixed(3)),
    excerpt: hit.chunk.content.slice(0, 220).replace(/\s+/g, ' ').trim(),
  };
}

function uniq<T>(arr: T[]): T[] { return Array.from(new Set(arr)); }

function guessBoard(reqs: PcbProjectWithRelations['requirements']) {
  const txt = reqs.map((r) => `${r.key} ${r.value}`).join(' ').toLowerCase();
  const layers = /4\s*layer|4 couches/.test(txt) ? 4 : 2;
  return { widthMm: 70, heightMm: 55, layers, thicknessMm: 1.6 };
}

function buildFallbackNetlist(project: PcbProjectWithRelations, specText: string) {
  const text = `${project.name} ${project.description || ''} ${specText}`.toLowerCase();
  const components: Array<{ ref: string; name: string; value?: string; footprint?: string; role?: string }> = project.components.map((c) => ({
    ref: c.reference,
    name: c.name,
    footprint: c.footprint || undefined,
    role: undefined,
  }));
  const nets: DesignNetDef[] = project.nets.map((n) => {
    const pins = Array.isArray(n.pins) ? (n.pins as Array<Record<string, unknown>>).map((p) => `${p?.componentId || p?.ref || '?'}.${p?.pinNumber || p?.pin || '?'}`) : [];
    const name = n.name || 'NET';
    const type: DesignNetDef['type'] = /gnd/.test(name.toLowerCase()) ? 'ground' : /vcc|vdd|5v|3v3|vin/.test(name.toLowerCase()) ? 'power' : 'signal';
    return { name, pins, type };
  });
  const connections = nets.flatMap((n) => {
    const out: Array<{ from: string; to: string; net: string }> = [];
    for (let i = 0; i < n.pins.length - 1; i++) {
      const from = n.pins[i];
      const to = n.pins[i + 1];
      if (from && to) out.push({ from, to, net: n.name });
    }
    return out;
  });

  // Minimal deterministic enrichment for simple LED flasher case when DB has no nets/components
  if (components.length === 0 && /led|clignot|555|astable/.test(text)) {
    components.push(
      { ref: 'U1', name: 'NE555', footprint: 'Package_DIP:DIP-8_W7.62mm', role: 'timer astable' },
      { ref: 'R1', name: 'Resistor 1k', value: '1k', footprint: 'Resistor_THT:R_Axial_DIN0207_L6.3mm_D2.5mm_P10.16mm_Horizontal', role: 'timing' },
      { ref: 'R2', name: 'Resistor 100k', value: '100k', footprint: 'Resistor_THT:R_Axial_DIN0207_L6.3mm_D2.5mm_P10.16mm_Horizontal', role: 'timing' },
      { ref: 'R3', name: 'Resistor 330', value: '330', footprint: 'Resistor_THT:R_Axial_DIN0207_L6.3mm_D2.5mm_P10.16mm_Horizontal', role: 'LED current limit' },
      { ref: 'C1', name: 'Capacitor 10uF', value: '10uF', footprint: 'Capacitor_THT:C_Disc_D5.0mm_W2.5mm_P5.00mm', role: 'timing' },
      { ref: 'C2', name: 'Capacitor 100nF', value: '100nF', footprint: 'Capacitor_THT:C_Disc_D5.0mm_W2.5mm_P5.00mm', role: 'decoupling' },
      { ref: 'D1', name: 'LED', footprint: 'LED_THT:LED_D5.0mm', role: 'indicator' },
      { ref: 'J1', name: 'Connector 2-pin', footprint: 'Connector_PinHeader_2.54mm:PinHeader_1x02_P2.54mm_Vertical', role: '5V input' },
    );
  }
  if (nets.length === 0 && /led|clignot|555|astable/.test(text)) {
    nets.push(
      { name: 'VCC_5V', type: 'power', pins: ['J1.1', 'U1.8', 'U1.4', 'R1.1', 'R3.1'] },
      { name: 'GND', type: 'ground', pins: ['J1.2', 'U1.1', 'C1.2', 'C2.2', 'D1.K'] },
      { name: 'TRIG_THRESH', type: 'signal', pins: ['U1.2', 'U1.6', 'C1.1', 'R2.2'] },
      { name: 'DISCH', type: 'signal', pins: ['U1.7', 'R1.2', 'R2.1'] },
      { name: 'OUT', type: 'signal', pins: ['U1.3', 'R3.2'] },
      { name: 'LED_A', type: 'signal', pins: ['R3.2', 'D1.A'] },
      { name: 'CTRL', type: 'analog', pins: ['U1.5', 'C2.1'] },
    );
  }
  const finalConnections = (connections.length > 0 ? connections : nets.flatMap((n) => {
    const out: Array<{ from: string; to: string; net: string }> = [];
    for (let i = 0; i < n.pins.length - 1; i++) {
      const from = n.pins[i];
      const to = n.pins[i + 1];
      if (from && to) out.push({ from, to, net: n.name });
    }
    return out;
  }));

  return { components, nets, connections: finalConnections, notes: [
    'Netlist générée (fallback déterministe si LLM indisponible).',
    'À valider: références, empreintes exactes et polarités avant routage.',
  ] };
}

function buildPlacement(netlist: Design1['netlist'], board: Design1['placement']['board'], existing: PcbProjectWithRelations['components']): { components: DesignComponentPlacement[]; rules: string[] } {
  const rules = [
    'Placer C2 (découplage) au plus près de U1.VCC (<= 5 mm).',
    'Garder la boucle de courant de sortie LED courte (U1.OUT -> R3 -> D1 -> GND).',
    'Séparer la boucle d’alimentation de la zone signal sensible (TRIG/THRES).',
    'Respecter les clearances fabricant (JLCPCB/PCBWay selon profil).',
  ];
  const posByRef = new Map(existing.map((c) => [c.reference.toUpperCase(), c]));
  const placed: DesignComponentPlacement[] = netlist.components.map((c, i) => {
    const ex = posByRef.get(c.ref.toUpperCase());
    const col = i % 4;
    const row = Math.floor(i / 4);
    return {
      ref: c.ref,
      name: c.name,
      xMm: ex?.positionX ?? 10 + col * 10,
      yMm: ex?.positionY ?? 10 + row * 10,
      rotationDeg: ex?.rotation ?? 0,
      side: 'top',
      note: c.role,
    };
  });
  // nudge known critical parts (deterministic). Spaced for real KiCad THT footprints (origin at pin 1).
  // Min spacing target >=5mm between component bodies/courtyards on 70x70mm board.
  for (const p of placed) {
    const ref = p.ref.toUpperCase();
    const name = (p.name || '').toLowerCase();
    if (ref === 'U1' || /ne555|\b555\b/.test(name)) { p.xMm = 20; p.yMm = 20; }
    if (ref === 'C2' || (/decoupl|100n/.test(name) && ref.startsWith('C'))) { p.xMm = 38; p.yMm = 8; p.note = ((p.note || '') + ' (decouplage pres U1, degage)').trim(); }
    if (ref === 'C1') { p.xMm = 6; p.yMm = 42; }
    if (ref === 'R1') { p.xMm = 6; p.yMm = 6; }
    if (ref === 'R2') { p.xMm = 20; p.yMm = 42; }
    if (ref === 'R3') { p.xMm = 45; p.yMm = 24; }
    if (ref === 'D1' || /led/.test(name)) { p.xMm = 60; p.yMm = 22; }
    if (ref === 'J1' || /conn|header|bornier|terminal/.test(name)) { p.xMm = 6; p.yMm = 24; }
  }
  // clamp to board
  for (const p of placed) {
    p.xMm = Math.max(3, Math.min(board.widthMm - 3, p.xMm));
    p.yMm = Math.max(3, Math.min(board.heightMm - 3, p.yMm));
  }
  return { components: placed, rules };
}

export function buildDrcErc(netlist: Design1['netlist'], placement: Design1['placement']): { checks: DesignRuleCheck[]; summary: { pass: number; fail: number; warning: number; todo: number } } {
  const checks: DesignRuleCheck[] = [];
  const refs = new Set(netlist.components.map((c) => c.ref.toUpperCase()));
  const hasGnd = netlist.nets.some((n) => n.type === 'ground' || n.name.toUpperCase().includes('GND'));
  const hasPower = netlist.nets.some((n) => n.type === 'power' || /VCC|VDD|5V|3V3|VIN/.test(n.name.toUpperCase()));
  const orphanPins = netlist.nets.flatMap((n) => n.pins.filter((p) => !refs.has(String(String(p).split('.')[0] || '').toUpperCase())).map((p) => `${n.name}:${p}`));
  const dupRef = netlist.components.map((c) => c.ref.toUpperCase()).filter((r, i, a) => a.indexOf(r) !== i);

  checks.push({ id: 'ERC-001', label: 'Références uniques', category: 'netlist', status: dupRef.length ? 'fail' : 'pass', detail: dupRef.length ? `Doublons: ${uniq(dupRef).join(', ')}` : 'Aucun doublon de référence.' });
  checks.push({ id: 'ERC-002', label: 'Présence net alimentation', category: 'netlist', status: hasPower ? 'pass' : 'fail', detail: hasPower ? 'Net alimentation détecté.' : 'Aucun net alimentation détecté.' });
  checks.push({ id: 'ERC-003', label: 'Présence net masse', category: 'netlist', status: hasGnd ? 'pass' : 'fail', detail: hasGnd ? 'Net GND détecté.' : 'Aucun net GND détecté.' });
  checks.push({ id: 'ERC-004', label: 'Pins orphelines / refs inconnues', category: 'netlist', status: orphanPins.length ? 'warning' : 'pass', detail: orphanPins.length ? `À vérifier: ${orphanPins.slice(0, 8).join(', ')}` : 'Aucune pin vers référence inconnue.' });

  // Placement overlap (coarse)
  const overlaps: string[] = [];
  for (let i = 0; i < placement.components.length; i++) {
    for (let j = i + 1; j < placement.components.length; j++) {
      const a = placement.components[i];
      const b = placement.components[j];
      if (!a || !b) continue;
      const dx = Math.abs(a.xMm - b.xMm), dy = Math.abs(a.yMm - b.yMm);
      if (dx < 2 && dy < 2) overlaps.push(`${a.ref}<->${b.ref}`);
    }
  }
  checks.push({ id: 'DRC-001', label: 'Chevauchement placement (approx.)', category: 'placement', status: overlaps.length ? 'warning' : 'pass', detail: overlaps.length ? `Chevauchements possibles: ${overlaps.slice(0, 8).join(', ')}` : 'Pas de chevauchement évident (contrôle grossier).' });
  checks.push({ id: 'DRC-002', label: 'Clearance fabricant (règle)', category: 'drc_erc', status: 'todo', detail: 'À vérifier avec profil fabricant (JLCPCB/PCBWay) lors du routage/DRC KiCad.' });
  checks.push({ id: 'DRC-003', label: 'Largeur piste / courant', category: 'drc_erc', status: 'todo', detail: 'À calculer via IPC-2221/outil KiCad selon courant réel.' });

  const summary = {
    pass: checks.filter((c) => c.status === 'pass').length,
    fail: checks.filter((c) => c.status === 'fail').length,
    warning: checks.filter((c) => c.status === 'warning').length,
    todo: checks.filter((c) => c.status === 'todo').length,
  };
  return { checks, summary };
}

function buildSimulations(project: PcbProjectWithRelations, netlist: Design1['netlist']): DesignSimulation[] {
  const text = `${project.name} ${project.description || ''} ${netlist.components.map((c) => c.name).join(' ')}`.toLowerCase();
  const sims: DesignSimulation[] = [];
  if (/555|astable|clignot/.test(text)) {
    // NE555 astable: f = 1.44 / ((R1 + 2*R2)*C1)
    const r1 = 1000, r2 = 100000, c1 = 10e-6;
    const f = 1.44 / ((r1 + 2 * r2) * c1);
    const duty = ((r1 + r2) / (r1 + 2 * r2)) * 100;
    const iLed = (5 - 2) / 330; // approx
    sims.push({
      name: 'Fréquence astable NE555',
      type: 'timing',
      input: { R1_ohm: r1, R2_ohm: r2, C1_F: c1, formula: 'f=1.44/((R1+2*R2)*C1)' },
      result: { frequency_hz: Number(f.toFixed(3)), duty_cycle_percent: Number(duty.toFixed(2)) },
      pass: f > 0.1 && f < 10,
      note: 'Ordre de grandeur attendu pour clignotant visible (~0.7 Hz).',
    });
    sims.push({
      name: 'Courant LED (approx.)',
      type: 'power',
      input: { Vcc_V: 5, Vf_led_V: 2, R3_ohm: 330 },
      result: { I_led_A: Number(iLed.toFixed(4)), I_led_mA: Number((iLed * 1000).toFixed(2)) },
      pass: iLed > 0.002 && iLed < 0.02,
      note: 'Courant nominal LED 5-10 mA visé (à ajuster selon LED).',
    });
  } else {
    sims.push({
      name: 'Simulation préliminaire',
      type: 'other',
      input: { project: project.name },
      result: { status: 'not_computed' },
      pass: false,
      note: 'Aucune simulation spécifique automatique. Ajouter paramètres (fréquence/courant/dissipation) selon le circuit.',
    });
  }
  return sims;
}

export function validateLlmNetlist(netlist: Design1['netlist']): { ok: boolean; reason?: string } {
  if (!netlist.components || netlist.components.length < 3) return { ok: false, reason: 'too_few_components' };
  if (!netlist.nets || netlist.nets.length < 2) return { ok: false, reason: 'too_few_nets' };
  const refs = new Set(netlist.components.map((c) => String(c.ref || '').toUpperCase()).filter(Boolean));
  if (refs.size !== netlist.components.length) return { ok: false, reason: 'duplicate_refs' };
  const hasPower = netlist.nets.some((n) => /vcc|vdd|5v|3v3|vin|power/i.test(`${n.name} ${n.type || ''}`));
  const hasGnd = netlist.nets.some((n) => /gnd|ground/i.test(`${n.name} ${n.type || ''}`));
  if (!hasPower || !hasGnd) return { ok: false, reason: 'missing_power_or_gnd' };
  const unknown = netlist.nets.flatMap((n) => (n.pins || []).map((p) => String(p).split('.')[0]?.toUpperCase() || '')).filter((r) => r && !refs.has(r));
  if (unknown.length > 0) return { ok: false, reason: 'unknown_pin_refs' };
  return { ok: true };
}

export function assertDesignNetlistValid(netlist: Design1['netlist']): void {
  const v = validateLlmNetlist(netlist);
  if (!v.ok) throw new Error(`DESIGN1_INVALID_NETLIST:${v.reason ?? 'invalid'}`);
}

export async function generateDesign(projectId: string): Promise<Design1> {
  const project = await prisma.pcbProject.findUnique({
    where: { id: projectId },
    include: { requirements: true, components: true, nets: true },
  }) as PcbProjectWithRelations | null;
  if (!project) throw new Error('Projet PCB introuvable');

  let cdc: { texte: string | null } | null = null;
  try {
    cdc = await prisma.cDCDocument.findUnique({ where: { projectId } }) as { texte: string | null } | null;
  } catch {
    // CDCDocument table may be absent in local env; fallback to project description.
    cdc = null;
  }
  const specText = (cdc?.texte || project.description || project.initialDescription || '').trim();
  const reqText = project.requirements.map((r) => `${r.key}:${r.value}`).join(' ');
  const queryBase = [project.name, project.description || '', specText, reqText].join(' ').slice(0, 1500);

  let specHits: RagSearchHit[] = [];
  let cdcHits: RagSearchHit[] = [];
  try { specHits = await searchRag('rag_spec', `${queryBase} placement decoupling clearance DRC ESP32 555 LED`, 5); } catch { /* ignore */ }
  try { cdcHits = await searchRag('rag_cdc', `${queryBase} design LED flasher board`, 3); } catch { /* ignore */ }
  const ragCitations = [...specHits, ...cdcHits].map(toCitation);
  const ragContext = [buildRagContext(specHits, 1800), buildRagContext(cdcHits, 1200)].filter(Boolean).join('\n\n');

  // LLM enrichment (optional) with validation + deterministic fallback
  let llmNetlist: Design1['netlist'] | null = null;
  if (hasLlmProvider() && specText) {
    try {
      const prompt = `Tu es un ingenieur electronique. Genere un DESIGN1 JSON minimal a partir de SPEC1.
Projet: ${project.name}
Description: ${project.description || ''}
SPEC1/CDC:
${specText.slice(0, 3500)}

Contexte RAG:
${ragContext.slice(0, 2500)}

Reponds UNIQUEMENT en JSON valide:
{"components":[{"ref":"U1","name":"...","value":"...","footprint":"...","role":"..."}],"nets":[{"name":"VCC","type":"power","pins":["U1.8","C1.1"]}],"notes":["..."]}`;
      const res = await callGroq([{ role: 'user', content: prompt }], process.env.GROQ_API_KEY?.trim() || undefined, {
        model: process.env.GROQ_MODEL,
        temperature: 0,
        maxTokens: 1600,
        timeout: 30000,
        responseFormat: 'json_object',
      });
      const parsed = JSON.parse(res.content) as Record<string, unknown>;
      const comps = Array.isArray(parsed?.components) ? parsed.components : [];
      const netsIn = Array.isArray(parsed?.nets) ? parsed.nets : [];
      if (comps.length > 0 || netsIn.length > 0) {
        const components = (comps as Array<Record<string, unknown>>).map((c) => ({ ref: String(c.ref || 'U?'), name: String(c.name || 'component'), value: c.value ? String(c.value) : undefined, footprint: c.footprint ? String(c.footprint) : undefined, role: c.role ? String(c.role) : undefined }));
        const nets: DesignNetDef[] = (netsIn as Array<Record<string, unknown>>).map((n) => ({ name: String(n.name || 'NET'), type: n.type as DesignNetDef['type'], pins: Array.isArray(n.pins) ? (n.pins as unknown[]).map((p) => String(p)) : [] }));
        const connections = nets.flatMap((n) => { const out: Array<{ from: string; to: string; net: string }> = []; for (let i=0;i<n.pins.length-1;i++) { const from=n.pins[i]; const to=n.pins[i+1]; if(from && to) out.push({from,to,net:n.name}); } return out; });
        const candidate = { components, nets, connections, notes: Array.isArray(parsed?.notes) ? (parsed.notes as unknown[]).map((x) => String(x)) : ['Netlist generee par LLM.'] };
        const v = validateLlmNetlist(candidate);
        if (v.ok) llmNetlist = candidate;
        else console.warn('[PCB][DESIGN] LLM netlist rejected, fallback deterministic:', v.reason);
      }
    } catch {
      // fallback below
    }
  }

  const deterministic = buildFallbackNetlist(project, specText);
  // Prefer deterministic netlist when available for known patterns (stability). Use validated LLM only when no deterministic match.
  const hasDeterministic = deterministic.components.length > 0 && deterministic.nets.length > 0 && project.components.length === 0;
  const netlist = hasDeterministic ? { ...deterministic, notes: [...deterministic.notes, ...(llmNetlist ? ['LLM ignoré pour garantir un résultat déterministe.'] : [])] } : (llmNetlist || deterministic);
  // Garde-fou D-DESIGN-LLM-FLAKY: ne jamais persister un DESIGN1 invalide (0 nets / incomplet).
  assertDesignNetlistValid(netlist);

  // RAG-ELK-LOT4 (additif): enrichissement pins nets depuis pins-validated.json (fallback unknown si absent).
  try {
    const loadedPins = await loadValidatedPins(project.id);
    const pinEnrichment = enrichNetlist(project.id, netlist.nets.map((n) => ({ name: n.name, pins: n.pins })), loadedPins);
    netlist.nets = netlist.nets.map((n) => {
      const enriched = pinEnrichment.nets.find((e) => e.name === n.name && e.pins.join('|') === n.pins.join('|'));
      return enriched ? { ...n, pinDetails: enriched.pinDetails } : n;
    });
    if (loadedPins.unknowns.length > 0) {
      netlist.notes = [...(netlist.notes || []), ...loadedPins.unknowns.map((u) => 'RAG-ELK: ' + u)];
    }
  } catch (e) {
    netlist.notes = [...(netlist.notes || []), 'RAG-ELK: enrichissement pins ignoré (' + (e instanceof Error ? e.message : String(e)) + ')'];
  }
  const board = guessBoard(project.requirements);
  const placement = buildPlacement(netlist, board, project.components);
  const drcErc = buildDrcErc(netlist, { board, ...placement });
  const simulations = buildSimulations(project, netlist);

  const design: Design1 = {
    id: project.id,
    projectId: project.id,
    projectName: project.name,
    version: 1,
    status: 'draft',
    generatedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    specSummary: {
      projectName: project.name,
      description: specText.slice(0, 2000),
      requirementCount: project.requirements.length,
      constraints: uniq(project.requirements.filter((r) => /contrainte|interdit|exclusion|sans/i.test(`${r.key} ${r.value}`)).map((r) => `${r.key}: ${r.value}`)).slice(0, 20),
    },
    netlist,
    placement: { board, ...placement },
    drcErc,
    simulations,
    ragCitations,
  };

  try {
    design.kicadPcbPath = await generateKicadPcb(design);
  } catch (e) {
    console.warn('[PCB][DESIGN] generateKicadPcb failed:', e instanceof Error ? e.message : e);
  }

  return storeDesign(design);
}
