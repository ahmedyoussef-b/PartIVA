import type { RagCollection, RagDocumentType } from './types';

export interface SuggestedMeta {
  title?: string;
  collection: RagCollection;
  module?: 'cdc' | 'spec' | 'design' | 'fab';
  document_type: RagDocumentType;
  component?: string;
  function?: string;
  tags: string[];
  confidence: number; // 0..1
  reasons: string[];
}

function norm(s: string): string {
  return (s || '').toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, ' ');
}

function has(hay: string, ...needles: string[]): boolean {
  return needles.some((n) => hay.includes(n.toLowerCase()));
}

function pushTag(tags: Set<string>, ...vals: string[]) {
  for (const v of vals) {
    const t = v.trim().toLowerCase();
    if (t) tags.add(t);
  }
}

export function suggestRagMetadata(input: { title?: string; source_url?: string; content: string; preferredCollection?: RagCollection }): SuggestedMeta {
  const title = (input.title || '').trim();
  const source = (input.source_url || '').trim();
  const content = (input.content || '').slice(0, 8000);
  const hay = norm(`${title}\n${source}\n${content}`);
  const tags = new Set<string>();
  const reasons: string[] = [];

  let collection: RagCollection = input.preferredCollection || 'rag_spec';
  let ragModule: SuggestedMeta['module'] = 'spec';
  let document_type: RagDocumentType = 'application_note';
  let component: string | undefined;
  let fn: string | undefined;
  let score = 0.2;

  // component
  if (has(hay, 'stm32', 'stm32f103', 'f103')) { component = 'stm32'; pushTag(tags, 'stm32', 'mcu'); score += 0.15; reasons.push('component:stm32'); }
  else if (has(hay, 'esp32')) { component = 'esp32'; pushTag(tags, 'esp32', 'mcu'); score += 0.15; reasons.push('component:esp32'); }
  else if (has(hay, 'ams1117')) { component = 'ams1117'; pushTag(tags, 'ams1117', 'ldo'); score += 0.1; reasons.push('component:ams1117'); }
  else if (has(hay, 'ne555')) { component = 'ne555'; pushTag(tags, 'ne555'); score += 0.1; reasons.push('component:ne555'); }
  else if (has(hay, 'usb')) { component = 'usb'; pushTag(tags, 'usb'); score += 0.05; }

  // function/module/type
  if (has(hay, 'bill of materials', 'bom', 'cpl')) { fn = fn || 'bom'; ragModule = 'cdc'; collection = 'rag_cdc'; document_type = 'cdc_reference'; pushTag(tags,'bom'); score+=0.15; reasons.push('bom/cdc'); }
  if (has(hay, 'board specifications', 'board spec', 'specification', 'cdc', 'cahier des charges')) { ragModule = 'cdc'; collection = 'rag_cdc'; document_type = 'cdc_reference'; fn = fn || 'board-spec'; pushTag(tags,'cdc','board-spec'); score+=0.15; reasons.push('cdc/spec'); }
  if (has(hay, 'schematic checklist', 'checklist')) { document_type = 'rule'; fn = fn || 'checklist'; pushTag(tags,'checklist'); score+=0.1; reasons.push('checklist'); }
  if (has(hay, 'decoupling', 'decoupl')) { fn = 'decoupling'; document_type = 'rule'; ragModule = 'spec'; collection = 'rag_spec'; pushTag(tags,'decoupling'); score+=0.1; }
  if (has(hay, 'crystal', 'hse', 'oscillator', 'load capacitor')) { fn = 'clock'; document_type = has(hay,'formula','calcul') ? 'rule' : 'rule'; ragModule = 'spec'; collection = 'rag_spec'; pushTag(tags,'crystal','clock'); score+=0.1; }
  if (has(hay, 'usb differential', 'impedance', '90 ohm', 'dp', 'dm')) { fn = 'usb'; document_type = 'rule'; ragModule = 'spec'; collection = 'rag_spec'; pushTag(tags,'usb','impedance'); score+=0.1; }
  if (has(hay, 'power supply', 'ldo', 'buck', 'ams1117', 'voltage regulator')) { fn = 'power'; ragModule = 'spec'; collection = 'rag_spec'; document_type = has(hay,'datasheet') ? 'datasheet' : 'rule'; pushTag(tags,'power'); score+=0.1; }
  if (has(hay, 'routing', 'trace width', 'clearance', 'via')) { fn = fn || 'routing'; ragModule = has(hay,'jlcpcb','pcbway','dfm','fabrication','gerber') ? 'fab' : 'design'; collection = 'rag_spec'; document_type = 'rule'; pushTag(tags,'routing'); score+=0.08; }
  if (has(hay, 'placement', 'layout')) { fn = fn || 'placement'; ragModule = 'design'; collection = 'rag_spec'; document_type = 'rule'; pushTag(tags,'placement','layout'); score+=0.08; }
  if (has(hay, 'jlcpcb', 'pcbway', 'gerber', 'cpl', 'manufacturing', 'dfm', 'design rules')) { ragModule = 'fab'; collection = 'rag_spec'; document_type = has(hay,'guide','export','how to') ? 'application_note' : 'rule'; fn = fn || (has(hay,'manufacturing','gerber','cpl') ? 'manufacturing' : 'drc'); pushTag(tags,'manufacturing'); score+=0.12; reasons.push('fab'); }
  if (has(hay, 'datasheet')) { document_type = 'datasheet'; collection = 'rag_spec'; pushTag(tags,'datasheet'); score+=0.1; }
  if (has(hay, 'application note', 'app note', 'an4879')) { document_type = 'application_note'; collection = 'rag_spec'; pushTag(tags,'application-note'); score+=0.08; }
  if (has(hay, '.kicad_dru', '(rule ', '(constraint ')) { document_type = 'rule'; collection = 'rag_spec'; ragModule = 'fab'; fn = fn || 'drc'; pushTag(tags,'kicad-dru','drc'); score+=0.2; reasons.push('kicad_dru'); }

  // source-based hints
  if (has(source, 'espressif')) pushTag(tags,'espressif');
  if (has(source, 'jlcpcb')) { pushTag(tags,'jlcpcb'); if (ragModule === 'spec') ragModule = 'fab'; }
  if (has(source, 'siliconwit/pcb-design-kicad')) pushTag(tags,'reference-project','kicad');

  // keep collection/module coherence
  if (ragModule === 'cdc') collection = 'rag_cdc';
  if (ragModule === 'spec' || ragModule === 'design' || ragModule === 'fab') collection = input.preferredCollection === 'rag_cdc' && has(hay,'cahier des charges','board spec','bom') ? 'rag_cdc' : 'rag_spec';
  // but explicit CDC signals win
  if ((['cdc_reference','project_case','product_pattern'] as string[]).includes(document_type)) collection = 'rag_cdc';

  const cleanTitle = title || (source ? source.split('/').filter(Boolean).slice(-1)[0] || 'Document' : 'Document');
  return {
    title: cleanTitle.slice(0, 140),
    collection,
    module: ragModule,
    document_type,
    component,
    function: fn,
    tags: Array.from(tags).slice(0, 20),
    confidence: Math.max(0.1, Math.min(0.95, score)),
    reasons,
  };
}
