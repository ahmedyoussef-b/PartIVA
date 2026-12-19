'use client';

import { useEffect, useMemo, useState } from 'react';
import { Database, RefreshCw, Search, Send, Eye, CheckCircle2, BookOpen } from 'lucide-react';

type RagCollection = 'rag_cdc' | 'rag_spec';
type RagStatus = 'draft' | 'reviewed' | 'active' | 'rejected';

type RagDoc = {
  id: string;
  collection: RagCollection;
  document_type: string;
  title: string;
  function?: string;
  component?: string;
  source?: string;
  source_url?: string;
  tags?: string[];
  updated_at: string;
  status: RagStatus;
  normalized_path: string;
};

type RagSuggestion = {
  title?: string;
  collection?: RagCollection;
  document_type?: string;
  module?: 'cdc' | 'spec' | 'design' | 'fab';
  component?: string;
  function?: string;
  tags?: string[];
  confidence?: number;
};

type QualityReport = {
  score?: number;
  level?: string;
  issues?: string[];
  [key: string]: unknown;
};

type ChunkPreviewItem = { index: number; section: string; chars: number; preview: string };
type ChunkPreview = { count: number; chunks: ChunkPreviewItem[] };
type ChunkProfile = { [key: string]: unknown } | null;
type PipelineInfo = {
  duplicate?: boolean;
  reason?: string;
  document?: { title?: string };
  status_applied?: string;
  quality?: QualityReport;
  chunksCount?: number;
  smoke?: { passed: number; total: number } | Array<{ ok?: boolean }>;
  createdCount?: number;
  skippedCount?: number;
  [key: string]: unknown;
};

type Preview = {
  title: string;
  content: string;
  source_url: string;
  canonical_url?: string;
  contentLength?: number;
  chunkPreview?: ChunkPreview;
  suggestion?: RagSuggestion;
  quality?: QualityReport;
  smokeQueries?: string[];
  chunkProfile?: ChunkProfile;
  pipeline?: PipelineInfo;
};

type CollectionStatus = { total?: number; activeOrReviewed?: number; index?: { exists?: boolean; count?: number } };
type RagStatusResponse = { collections?: Record<string, CollectionStatus> } | null;
type SearchHit = {
  score?: number;
  chunk?: { section?: string; content?: string; source_path?: string };
  document?: { id?: string; title?: string; collection?: string; document_type?: string };
  [key: string]: unknown;
};
type PreviewDoc = { meta: RagDoc & { [key: string]: unknown }; content: string; path: string };
type EditMeta = { [key: string]: unknown; id?: string; title?: string; status?: RagStatus; module?: string; component?: string; function?: string; source?: string; source_url?: string; tagsText?: string; collection?: RagCollection; document_type?: string } | null;
type SplitRule = { match?: string; collection?: RagCollection; document_type?: string; module?: string; function?: string; component?: string; tags?: string[]; [key: string]: unknown };

function getErrorMessage(e: unknown, fallback: string): string {
  if (e instanceof Error && e.message) return e.message;
  if (typeof e === 'string' && e) return e;
  return fallback;
}

const DOC_TYPES: Record<RagCollection, { value: string; label: string }[]> = {
  rag_cdc: [
    { value: 'cdc_reference', label: 'CDC de référence' },
    { value: 'project_case', label: 'Cas projet' },
    { value: 'product_pattern', label: 'Pattern produit' },
  ],
  rag_spec: [
    { value: 'rule', label: 'Règle d’art' },
    { value: 'datasheet', label: 'Datasheet' },
    { value: 'application_note', label: 'Note d’application' },
    { value: 'standard', label: 'Standard / norme' },
    { value: 'correction', label: 'Correction / retour terrain' },
  ],
};

const STATUS_LABELS: Record<RagStatus, string> = {
  draft: 'Brouillon (non utilisé)',
  reviewed: 'Validé (utilisé par RAG)',
  active: 'Actif (utilisé par RAG)',
  rejected: 'Rejeté',
};

const SOURCES: Array<{name:string;url:string;use:string;collection:RagCollection;type:string;tags:string;module:'cdc'|'spec'|'design'|'fab'}> = [
  { name: 'PCB Parts MCP Server — 382 sources de règles', url: 'https://github.com/lowvoltagenation/pcb-parts-mcp', use: 'Règles de conception/DFM par domaine (audio, CAN, Ethernet, ESP32, thermique…).', collection: 'rag_spec' as RagCollection, type: 'rule', tags: 'rules,design-rules,dfm', module: 'spec' },
  { name: 'KiCad Custom DRC Rules (S-expression)', url: 'https://docs.kicad.org/master/en/pcbnew/pcbnew.html#custom_design_rules', use: 'Format de règle condition → contrainte → sévérité.', collection: 'rag_spec' as RagCollection, type: 'rule', tags: 'kicad,drc,rule-format,s-expression', module: 'spec' },
  { name: 'KiCad DRC Rules pour JLCPCB (4 couches)', url: 'https://github.com/tinfever/KiCAD-Custom-DRC-Rules-for-JLCPCB-with-Unit-Tests', use: 'Règles fabricant + cas PASS/FAIL.', collection: 'rag_spec' as RagCollection, type: 'rule', tags: 'jlcpcb,drc,manufacturing', module: 'fab' },
  { name: 'kicad-druid (JLCPCB/PCBWay/Generic, source TOML + .kicad_dru)', url: 'https://raw.githubusercontent.com/Cimos/kicad-druid/main/JLCPCB/JLCPCB.kicad_dru', use: 'Règles .kicad_dru validées (TOML source + CI). Utiliser les URLs raw des fichiers .kicad_dru.', collection: 'rag_spec' as RagCollection, type: 'rule', tags: 'kicad,drc,kicad-dru,jlcpcb,pcbway,generic', module: 'fab' },
  { name: 'Awesome PCB Workflow', url: 'https://github.com/stars/kitspace/lists/awesome-pcb-workflow', use: 'Outils/workflow DRC, DFM, simulation, routage.', collection: 'rag_spec' as RagCollection, type: 'application_note', tags: 'workflow,drc,dfm,tools', module: 'spec' },
  { name: 'Awesome KiCad Projects', url: 'https://github.com/stars/kitspace/lists/awesome-kicad-projects', use: 'Projets KiCad réels (base CDC/références).', collection: 'rag_cdc' as RagCollection, type: 'project_case', tags: 'kicad,cdc,reference-project', module: 'cdc' },
  { name: 'pcb-designs (mp-se, KiCad 9.0)', url: 'https://github.com/mp-se/pcb-designs', use: 'Sous-circuits testés réutilisables.', collection: 'rag_cdc' as RagCollection, type: 'cdc_reference', tags: 'kicad,subcircuit,reference', module: 'cdc' },
  { name: 'AtlasPCB — 12 changements DFM', url: 'https://atlaspcb.com/blog/12-dfm-changes-that-prevent-pcb-production-failures/', use: 'Règles DFM chiffrées (fabrication).', collection: 'rag_spec' as RagCollection, type: 'rule', tags: 'dfm,manufacturing,atlaspcb', module: 'fab' },
  { name: 'IPC-2221 (référence / résumé public)', url: 'https://www.ipc.org/TOC/IPC-2221B.pdf', use: 'Référence normative (structure). Ne pas copier du contenu payant.', collection: 'rag_spec' as RagCollection, type: 'standard', tags: 'ipc,standard,design-rules', module: 'spec' as const },
  { name: 'STM32 USB board spec (exemple CDC)', url: 'https://raw.githubusercontent.com/SiliconWit/pcb-design-kicad/refs/heads/main/stm32-usb-development-board.mdx', use: 'Exemple CDC/spec matériel complet (M1).', collection: 'rag_cdc' as RagCollection, type: 'cdc_reference', tags: 'cdc,stm32,board-spec', module: 'cdc' as const },
  { name: 'ESP32 schematic checklist (Espressif)', url: 'https://raw.githubusercontent.com/espressif/esp-hardware-design-guidelines/master/docs/en/schematic-checklist.rst', use: 'Checklist règles de conception schéma (M1/M2).', collection: 'rag_spec' as RagCollection, type: 'rule', tags: 'esp32,checklist,schematic,power,clock,rf', module: 'cdc' as const },
  { name: 'IPC standards summary (patterns repo)', url: 'https://raw.githubusercontent.com/commons-os/patterns/refs/heads/main/_patterns/ipc-standards-for-pcb-design-ipc-2221.md', use: 'Résumé IPC-2221 (dimensionnement/clearance/thermique).', collection: 'rag_spec' as RagCollection, type: 'standard', tags: 'ipc,clearance,thermal,trace-width', module: 'spec' as const },
  { name: 'IPC formulas (codeyourpcb)', url: 'https://raw.githubusercontent.com/szymontex/codeyourpcb/0c725a1ea383c60797d4c8f235fb4080349cbfe1/docs/pcb-knowledge/ipc-standards.md', use: 'Formules largeur piste/clearance (à valider avant activation).', collection: 'rag_spec' as RagCollection, type: 'rule', tags: 'ipc,formula,trace-width,clearance', module: 'spec' as const },
  { name: 'Manufacturing rules (kicad-tools)', url: 'https://raw.githubusercontent.com/rjwalters/kicad-tools/refs/heads/main/docs/reference/manufacturers.md', use: 'Règles fabricants (JLCPCB/PCBWay/OSHPark).', collection: 'rag_spec' as RagCollection, type: 'rule', tags: 'manufacturing,jlcpcb,pcbway,oshpark', module: 'fab' as const },
  { name: 'Exemple schéma KiCad (.kicad_sch)', url: 'https://raw.githubusercontent.com/mirekkolar/3dev/be9f6513d4013fd9a9e88510a7c48b0ef1134dd3/project/kicad/example_circuit/example_circuit.kicad_sch', use: 'Exemple schéma simple pour parsing/référence design.', collection: 'rag_spec' as RagCollection, type: 'application_note', tags: 'kicad,schematic,example', module: 'design' as const },
  { name: 'JLCPCB export guide (kicad-tools)', url: 'https://raw.githubusercontent.com/2AMLogic/kicad-tools/refs/heads/main/docs/guides/manufacturing-export.md', use: 'Guide export BOM/CPL/Gerbers JLCPCB.', collection: 'rag_spec' as RagCollection, type: 'application_note', tags: 'jlcpcb,export,bom,cpl,gerber', module: 'fab' as const },
];

export default function RagAdminPage() {
  const [collection, setCollection] = useState<RagCollection>('rag_spec');
  const [docType, setDocType] = useState<string>('rule');
  const [moduleName, setModuleName] = useState<'cdc'|'spec'|'design'|'fab'>('spec');
  const [sourceUrl, setSourceUrl] = useState('');
  const [splitUrl, setSplitUrl] = useState('');
  const [autoSuggest, setAutoSuggest] = useState(true);
  const [splitRulesJson, setSplitRulesJson] = useState(JSON.stringify([
    { match: 'what we are building', collection: 'rag_cdc', document_type: 'cdc_reference', module: 'cdc', function: 'board_overview', component: 'stm32', tags: ['stm32','cdc','board-spec'] },
    { match: 'board specifications', collection: 'rag_cdc', document_type: 'cdc_reference', module: 'cdc', function: 'board_spec', component: 'stm32', tags: ['stm32','cdc','board-spec'] },
    { match: 'pinout', collection: 'rag_spec', document_type: 'datasheet_extract', module: 'spec', function: 'pinout', component: 'stm32', tags: ['stm32','pinout'] },
    { match: 'power supply', collection: 'rag_spec', document_type: 'rule', module: 'spec', function: 'power', component: 'stm32', tags: ['stm32','power','ldo'] },
    { match: 'decoupling', collection: 'rag_spec', document_type: 'rule', module: 'spec', function: 'power', component: 'stm32', tags: ['stm32','decoupling','power'] },
    { match: 'clock', collection: 'rag_spec', document_type: 'rule', module: 'spec', function: 'clock', component: 'stm32', tags: ['stm32','clock','crystal'] },
    { match: 'crystal', collection: 'rag_spec', document_type: 'rule', module: 'spec', function: 'clock', component: 'stm32', tags: ['stm32','crystal','hse','lse'] },
    { match: 'usb', collection: 'rag_spec', document_type: 'rule', module: 'spec', function: 'usb', component: 'stm32', tags: ['stm32','usb'] },
    { match: 'reset', collection: 'rag_spec', document_type: 'rule', module: 'spec', function: 'reset', component: 'stm32', tags: ['stm32','reset','nrst'] },
    { match: 'boot', collection: 'rag_spec', document_type: 'rule', module: 'spec', function: 'boot', component: 'stm32', tags: ['stm32','boot'] },
    { match: 'swd', collection: 'rag_spec', document_type: 'rule', module: 'spec', function: 'debug', component: 'stm32', tags: ['stm32','swd','debug'] },
    { match: 'schematic', collection: 'rag_spec', document_type: 'application_note', module: 'spec', function: 'schematic', component: 'stm32', tags: ['stm32','schematic'] },
    { match: 'pcb layout', collection: 'rag_spec', document_type: 'rule', module: 'design', function: 'layout', component: 'stm32', tags: ['stm32','layout','routing'] },
    { match: 'layout', collection: 'rag_spec', document_type: 'rule', module: 'design', function: 'layout', component: 'stm32', tags: ['stm32','layout'] },
    { match: 'manufacturing', collection: 'rag_spec', document_type: 'checklist', module: 'fab', function: 'manufacturing', component: 'stm32', tags: ['stm32','jlcpcb','gerber','bom'] },
    { match: 'bom', collection: 'rag_spec', document_type: 'checklist', module: 'fab', function: 'bom', component: 'stm32', tags: ['stm32','bom','cpl'] },
    { match: 'gerber', collection: 'rag_spec', document_type: 'checklist', module: 'fab', function: 'manufacturing', component: 'stm32', tags: ['stm32','gerber','drc'] },
    { match: 'flash', collection: 'rag_spec', document_type: 'checklist', module: 'fab', function: 'bringup', component: 'stm32', tags: ['stm32','flash','bringup'] }
  ], null, 2));
  const [preview, setPreview] = useState<Preview | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [component, setComponent] = useState('');
  const [fn, setFn] = useState('');
  const [tags, setTags] = useState('');
  const [status, setStatus] = useState<RagStatus>('draft');
  const [docs, setDocs] = useState<RagDoc[]>([]);
  const [listCollection, setListCollection] = useState<'all' | RagCollection>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [, setMsg] = useState<string | null>(null);
  const [, setErr] = useState<string | null>(null);
  const [ragStatus, setRagStatus] = useState<RagStatusResponse>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchHits, setSearchHits] = useState<SearchHit[]>([]);
  const [pipelineResult, setPipelineResult] = useState<PipelineInfo | null>(null);
  const [previewDoc, setPreviewDoc] = useState<PreviewDoc | null>(null);
  const [editMeta, setEditMeta] = useState<EditMeta>(null);

  const filteredDocs = useMemo(() => {
    return docs.filter((d) => {
      if (listCollection !== 'all' && d.collection !== listCollection) return false;
      if (statusFilter !== 'all' && d.status !== statusFilter) return false;
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return [d.title, d.component, d.function, d.source, d.document_type, ...(d.tags || [])].filter(Boolean).join(' ').toLowerCase().includes(q);
    });
  }, [docs, listCollection, statusFilter, search]);

  async function loadAll() {
    setLoading(true);
    setErr(null);
    try {
      const [dRes, sRes] = await Promise.all([
        fetch('/api/rag/documents', { cache: 'no-store' }),
        fetch('/api/rag/status', { cache: 'no-store' }),
      ]);
      const d = await dRes.json();
      const s = await sRes.json();
      if (!dRes.ok) throw new Error(d.error || 'Erreur chargement documents');
      if (sRes.ok) setRagStatus(s);
      setDocs(Array.isArray(d.documents) ? d.documents : []);
    } catch (e: unknown) {
      setErr(getErrorMessage(e, 'Erreur chargement'));
    } finally {
      setLoading(false);
    }
  }

  // eslint-disable-next-line react-hooks/set-state-in-effect -- mount data load; synchronous loading reset is intentional
  useEffect(() => { loadAll(); }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- derived reset on collection change; intentional
  useEffect(() => { setDocType(DOC_TYPES[collection][0]?.value || ''); }, [collection]);

  function applySuggestion(sug?: RagSuggestion | null) {
    if (!sug) return;
    if (sug.title) setTitle(String(sug.title));
    if (sug.collection) setCollection(sug.collection);
    if (sug.document_type) setDocType(String(sug.document_type));
    if (sug.module) setModuleName(sug.module);
    if (sug.component) setComponent(String(sug.component));
    if (sug.function) setFn(String(sug.function));
    if (Array.isArray(sug.tags)) setTags(sug.tags.join(', '));
  }

  async function runSplitPipeline() {
    const url = (splitUrl || sourceUrl).trim();
    if (!url) { setErr('URL requise pour le pipeline split.'); return; }
    setBusy('pipeline-split'); setErr(null); setMsg(null); setPipelineResult(null);
    try {
      let rules: SplitRule[] = [];
      try { rules = JSON.parse(splitRulesJson); } catch { throw new Error('JSON des règles invalide'); }
      if (!Array.isArray(rules) || rules.length === 0) throw new Error('rules[] requis');
      const res = await fetch('/api/rag/pipeline/url', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ source_url: url, rules, auto_promote: true, min_quality_score: 60 }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Pipeline split échoué');
      setPipelineResult(data);
      const smokeArr = Array.isArray(data.smoke) ? (data.smoke as Array<{ok?:boolean}>) : [];
      const smokeOk = smokeArr.filter((x)=>Boolean(x.ok)).length;
      const smokeTotal = smokeArr.length;
      setMsg(`Pipeline split terminé: ${data.createdCount || 0} doc(s) créés, ${data.skippedCount || 0} ignorés, smoke ${smokeOk}/${smokeTotal}`);
      await loadAll();
    } catch (e: unknown) { setErr(getErrorMessage(e, 'Erreur pipeline split')); } finally { setBusy(null); }
  }

  async function runUrlPipeline() {
    if (!sourceUrl.trim()) return;
    setBusy('pipeline'); setErr(null); setMsg(null);
    try {
      const res = await fetch('/api/rag/pipeline/url', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ source_url: sourceUrl.trim(), collection, module: moduleName, document_type: docType, title: title.trim() || undefined, component: component.trim() || undefined, function: fn.trim() || undefined, tags: tags.split(',').map(t=>t.trim()).filter(Boolean), status, auto_promote: true, min_quality_score: 60 }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Pipeline URL échoué');
      if (data.duplicate) {
        setMsg(`Pipeline: doublon détecté (${data.reason || 'duplicate'}) — doc existant: ${data.document?.title || ''}`);
      } else {
        setMsg(`Pipeline terminé: ${data.document?.title || 'document'} · statut=${data.status_applied} · qualité=${data.quality?.score ?? '-'} · chunks=${data.chunksCount ?? 0} · smoke=${data.smoke ? data.smoke.passed + '/' + data.smoke.total : 'non exécuté'}`);
      }
      setPipelineResult(data);
      await loadAll();
    } catch (e: unknown) { setErr(getErrorMessage(e, 'Erreur pipeline URL')); } finally { setBusy(null); }
  }

  async function doPreview(urlOverride?: string) {
    const url = (urlOverride || sourceUrl).trim();
    if (!url) return;
    if (urlOverride) setSourceUrl(urlOverride);
    setBusy('preview'); setErr(null); setMsg(null);
    try {
      const res = await fetch('/api/rag/preview', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ source_url: url, collection }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Prévisualisation impossible');
      setPreview(data);
      setTitle(data.title || '');
      setContent(data.content || '');
      if (autoSuggest && data.suggestion) applySuggestion(data.suggestion);
      setMsg(`Prévisualisation prête (${data.contentLength || (data.content || '').length} caractères, ${data.chunkPreview?.count || 0} chunk(s) détectés)${data.suggestion ? ` · suggestion métadonnées ${Math.round((data.suggestion.confidence||0)*100)}%` : ''}. Vérifie puis enregistre.`);
    } catch (e: unknown) { setErr(getErrorMessage(e, 'Erreur')); } finally { setBusy(null); }
  }

  async function ingestCurrent() {
    setBusy('ingest'); setErr(null); setMsg(null);
    try {
      const body = {
        collection, module: moduleName, document_type: docType, mode: 'text',
        title: title.trim(), content: content.trim(),
        source_url: (preview?.source_url || sourceUrl || '').trim() || undefined,
        component: component.trim() || undefined,
        function: fn.trim() || undefined,
        tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
        status, source: (preview?.source_url || sourceUrl) ? 'web' : 'manuel',
      };
      const res = await fetch('/api/rag/ingest', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Enregistrement échoué');
      if (data.duplicate) setMsg(`Doublon détecté : document déjà présent (${data.meta?.title || title}). Import ignoré.`);
      else setMsg(`Document enregistré (${data.chunksCount} morceau(x), statut ${data.meta?.status}). Étape suivante : reconstruire l'index.`);
      await loadAll();
    } catch (e: unknown) { setErr(getErrorMessage(e, 'Erreur')); } finally { setBusy(null); }
  }

  async function ingestSplit() {
    setBusy('split'); setErr(null); setMsg(null);
    try {
      let rules: SplitRule[] = [];
      try { rules = JSON.parse(splitRulesJson); } catch { throw new Error('JSON des règles invalide'); }
      if (!Array.isArray(rules) || rules.length === 0) throw new Error('rules[] requis');
      const url = (splitUrl || sourceUrl).trim();
      if (!url) throw new Error('URL requise pour le split');
      const res = await fetch('/api/rag/ingest/split', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ source_url: url, status, rules, source: 'web' }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Import split échoué');
      setMsg(`Découpage/import terminé: ${data.createdCount} créé(s), ${data.duplicates || 0} doublon(s) ignoré(s), ${data.skippedCount} section(s) sans règle / ${data.sections} détectées.`);
      await loadAll();
    } catch (e: unknown) { setErr(getErrorMessage(e, 'Erreur import split')); } finally { setBusy(null); }
  }

  async function setDocStatus(id: string, nextStatus: RagStatus) {
    setBusy(`status:${id}`); setErr(null);
    try {
      const res = await fetch('/api/rag/documents/status', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, status: nextStatus }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'MAJ statut échouée');
      await loadAll();
    } catch (e: unknown) { setErr(getErrorMessage(e, 'Erreur')); } finally { setBusy(null); }
  }

  async function openPreviewDoc(id: string) {
    setBusy(`preview:${id}`); setErr(null);
    try {
      const res = await fetch(`/api/rag/documents/content?id=${encodeURIComponent(id)}`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Prévisualisation impossible');
      setPreviewDoc({ meta: data.meta, content: data.content || '', path: data.path || '' });
      setEditMeta({ ...data.meta, tagsText: (data.meta?.tags || []).join(', ') });
    } catch (e: unknown) { setErr(getErrorMessage(e, 'Erreur')); } finally { setBusy(null); }
  }

  async function smokeDoc(id: string, queries?: string[]) {
    setBusy(`smoke:${id}`); setErr(null); setMsg(null);
    try {
      const res = await fetch('/api/rag/smoke-test', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ id, queries }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Smoke test échoué');
      setMsg(`Smoke test: ${data.passed}/${data.total} requête(s) OK (${data.collection})`);
      await loadAll();
      if (previewDoc?.meta?.id === id) await openPreviewDoc(id);
      return data;
    } catch (e: unknown) { setErr(getErrorMessage(e, 'Erreur smoke test')); } finally { setBusy(null); }
  }

  async function rechunkDoc(id: string) {
    setBusy(`rechunk:${id}`); setErr(null); setMsg(null);
    try {
      const res = await fetch('/api/rag/documents/rechunk', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Re-découpage échoué');
      setMsg(`Document re-découpé (${data.chunksCount} chunk(s)). Pense à reconstruire l'index de la collection.`);
      await loadAll();
      if (previewDoc?.meta?.id === id) await openPreviewDoc(id);
    } catch (e: unknown) { setErr(getErrorMessage(e, 'Erreur')); } finally { setBusy(null); }
  }

  async function resetRagAll() {
    const ok = confirm('RESET COMPLET RAG local ?\n\nCela supprime tous les documents rag_cdc/rag_spec et les index vectoriels locaux.\nCette action est irréversible.');
    if (!ok) return;
    const typed = prompt('Tape RESET_RAG pour confirmer le reset complet :');
    if (typed !== 'RESET_RAG') { setErr('Reset annulé (confirmation invalide).'); return; }
    setBusy('reset-rag'); setErr(null); setMsg(null);
    try {
      const res = await fetch('/api/rag/reset', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ confirm: 'RESET_RAG', scope: 'all' }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Reset RAG échoué');
      setDocs([]);
      setPreview(null); setPreviewDoc(null); setEditMeta(null); setSearchHits([]);
      setMsg('RAG local réinitialisé (rag_cdc, rag_spec, index vectoriels). Base saine prête.');
      await loadAll();
    } catch (e: unknown) { setErr(getErrorMessage(e, 'Erreur reset RAG')); } finally { setBusy(null); }
  }

  async function bulkValidateAndRebuild() {
    const targets = filteredDocs.filter((d)=>d.status === 'draft');
    if (!confirm(`Valider ${targets.length} brouillon(s) visible(s) puis reconstruire les 2 index ?`)) return;
    setBusy('bulk-auto'); setErr(null); setMsg(null);
    try {
      for (const d of targets) {
        const res = await fetch('/api/rag/documents/status', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ id:d.id, status:'reviewed' }) });
        const data = await res.json();
        if(!res.ok) throw new Error(data.error || 'MAJ statut échouée');
      }
      const cdc = await fetch('/api/rag/index/rebuild', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ collection: 'rag_cdc' }) }).then(r=>r.json());
      const spec = await fetch('/api/rag/index/rebuild', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ collection: 'rag_spec' }) }).then(r=>r.json());
      if (cdc.error) throw new Error(cdc.error);
      if (spec.error) throw new Error(spec.error);
      setMsg(`Auto terminé: ${targets.length} validé(s), index rag_cdc=${cdc.count}, rag_spec=${spec.count}.`);
      await loadAll();
    } catch(e: unknown){ setErr(getErrorMessage(e,'Erreur auto')); } finally { setBusy(null); }
  }

  async function bulkValidateVisible() {
    const targets = filteredDocs.filter((d)=>d.status === 'draft');
    if (targets.length === 0) { setMsg('Aucun brouillon à valider dans la vue.'); return; }
    if (!confirm(`Valider ${targets.length} document(s) brouillon(s) affiché(s) ?`)) return;
    setBusy('bulk-validate'); setErr(null); setMsg(null);
    try {
      for (const d of targets) {
        const res = await fetch('/api/rag/documents/status', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ id:d.id, status:'reviewed' }) });
        const data = await res.json();
        if(!res.ok) throw new Error(data.error || 'MAJ statut échouée');
      }
      setMsg(`${targets.length} document(s) validé(s). Pense à reconstruire l'index.`);
      await loadAll();
    } catch(e: unknown){ setErr(getErrorMessage(e,'Erreur validation lot')); } finally { setBusy(null); }
  }

  async function savePreviewMeta() {
    if (!editMeta?.id) return;
    setBusy('save-meta'); setErr(null); setMsg(null);
    try {
      const res = await fetch('/api/rag/documents/update', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
        id: editMeta.id,
        title: editMeta.title,
        function: editMeta.function,
        component: editMeta.component,
        source: editMeta.source,
        source_url: editMeta.source_url,
        version: editMeta.version,
        tags: String(editMeta.tagsText || '').split(',').map((t:string)=>t.trim()).filter(Boolean),
        status: editMeta.status,
        module: editMeta.module || undefined,
      }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Mise à jour échouée');
      setMsg('Métadonnées mises à jour.');
      setPreviewDoc((p) => p ? { ...p, meta: data.meta as PreviewDoc['meta'] } : p);
      setEditMeta((m) => ({ ...((m ?? {}) as Record<string, unknown>), ...(data.meta as Record<string, unknown>), tagsText: (((data.meta as {tags?: string[]})?.tags) || []).join(', ') }) as EditMeta);
      await loadAll();
    } catch (e: unknown) { setErr(getErrorMessage(e, 'Erreur')); } finally { setBusy(null); }
  }

  async function deleteDoc(id: string, title: string) {
    if (!confirm(`Supprimer définitivement ce document RAG ?\n\n${title}\n\nCette action supprime les fichiers .md/.meta.json/.chunks.json locaux.`)) return;
    setBusy(`delete:${id}`); setErr(null); setMsg(null);
    try {
      const res = await fetch('/api/rag/documents/delete', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Suppression échouée');
      setMsg(`Document supprimé: ${title}`);
      await loadAll();
    } catch (e: unknown) { setErr(getErrorMessage(e, 'Erreur')); } finally { setBusy(null); }
  }

    async function rebuildBoth() {
    setBusy('rebuild-both'); setErr(null); setMsg(null);
    try {
      const cdc = await fetch('/api/rag/index/rebuild', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ collection: 'rag_cdc' }) }).then(r=>r.json());
      const spec = await fetch('/api/rag/index/rebuild', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ collection: 'rag_spec' }) }).then(r=>r.json());
      if (cdc.error) throw new Error(cdc.error);
      if (spec.error) throw new Error(spec.error);
      setMsg(`Index reconstruits: rag_cdc=${cdc.count} chunk(s), rag_spec=${spec.count} chunk(s).`);
      await loadAll();
    } catch (e: unknown) { setErr(getErrorMessage(e, 'Rebuild échoué')); } finally { setBusy(null); }
  }

  async function rebuildIndex(target: RagCollection) {
    setBusy('rebuild-' + target); setErr(null); setMsg(null);
    try {
      const res = await fetch('/api/rag/index/rebuild', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ collection: target }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Rebuild échoué');
      setMsg(`Index ${target} reconstruit (${data.count} morceaux).`);
      await loadAll();
    } catch (e: unknown) { setErr(getErrorMessage(e, 'Erreur')); } finally { setBusy(null); }
  }

  async function runSearch() {
    if (!searchQuery.trim()) return;
    setBusy('search'); setErr(null);
    try {
      const res = await fetch('/api/rag/search', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ collection, query: searchQuery, limit: 5 }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Recherche échouée');
      setSearchHits(data.hits || []);
    } catch (e: unknown) { setErr(getErrorMessage(e, 'Erreur')); } finally { setBusy(null); }
  }

  function prefillSource(s: typeof SOURCES[number]) {
    setCollection(s.collection);
    setDocType(s.type);
    setModuleName(s.module);
    setSourceUrl(s.url);
    setTags(s.tags);
    setStatus('draft');
    setComponent('');
    setFn('');
    setMsg(`Source pré-remplie : ${s.name}. Prévisualisation automatique en cours...`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    void doPreview(s.url);
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-foreground"><Database className="h-6 w-6" /> RAG / Pipeline données web</h1>
          <p className="text-sm text-muted-foreground">Objectif : récupérer des sources web, les trier, puis les enregistrer dans la base RAG locale pour aider l’IA à proposer de meilleures solutions.</p>
        </div>
        <button onClick={loadAll} className="inline-flex items-center gap-2 rounded border px-3 py-2 text-sm hover:bg-muted" disabled={loading}><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Actualiser</button>
      </div>

      <section className="rounded-lg border bg-card p-4 space-y-3">
        <h2 className="font-semibold">Guide unique (ordre logique)</h2>
        <div className="grid gap-2 md:grid-cols-5 text-xs">
          <div className={`rounded border p-2 ${sourceUrl.trim() ? 'bg-green-50 border-green-200' : ''}`}><div className="font-medium">1. Source</div><div>Coller l’URL (rien n’est importé sans action).</div></div>
          <div className={`rounded border p-2 ${preview ? 'bg-green-50 border-green-200' : ''}`}><div className="font-medium">2. Prévisualiser</div><div>Contrôle contenu nettoyé + découpage + métadonnées + qualité.</div></div>
          <div className={`rounded border p-2 ${title.trim() && content.trim() ? 'bg-green-50 border-green-200' : ''}`}><div className="font-medium">3. Enregistrer</div><div>Créer le doc local (ou <strong>Pipeline auto</strong>).</div></div>
          <div className={`rounded border p-2 ${(ragStatus?.collections?.rag_cdc?.activeOrReviewed||0)+(ragStatus?.collections?.rag_spec?.activeOrReviewed||0) > 0 ? 'bg-green-50 border-green-200' : ''}`}><div className="font-medium">4. Valider + indexer</div><div>Valider les docs utiles puis reconstruire l’index de la collection.</div></div>
          <div className={`rounded border p-2 ${searchHits.length > 0 ? 'bg-green-50 border-green-200' : ''}`}><div className="font-medium">5. Tester</div><div>Smoke test + recherche manuelle.</div></div>
        </div>
        <div className="text-xs text-muted-foreground space-y-1">
          <div><strong>Chemin rapide :</strong> URL → <strong>Lancer pipeline complet (étapes 1→6)</strong> → vérifier le résultat.</div>
          <div><strong>Chemin manuel :</strong> URL → Prévisualiser → Ajuster → Enregistrer → Valider → Reconstruire index → Smoke test → Recherche test.</div>
        </div>
      </section>

      <section className="rounded-lg border bg-card p-4 space-y-4">
        <h2 className="font-semibold">Étape 1 — Source web</h2>
        <p className="text-sm text-muted-foreground">Colle une URL. Puis clique <strong>Prévisualiser</strong> (contrôle) ou <strong>Pipeline auto</strong> (import + index + test si qualité OK).</p>
        <div className="flex flex-col gap-3 md:flex-row">
          <input className="w-full rounded border px-3 py-2 text-sm" placeholder="https://raw.githubusercontent.com/..." value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            <button onClick={() => void doPreview()} disabled={busy==='preview' || !sourceUrl.trim()} className="inline-flex items-center gap-2 rounded border px-3 py-2 text-sm disabled:opacity-50"><Eye className="h-4 w-4" />Prévisualiser</button>
            <label className="inline-flex items-center gap-2 text-xs text-muted-foreground"><input type="checkbox" checked={autoSuggest} onChange={(e)=>setAutoSuggest(e.target.checked)} /> Auto-remplir métadonnées</label>
            {preview?.suggestion && <button onClick={()=>applySuggestion(preview.suggestion)} className="inline-flex items-center gap-2 rounded border px-3 py-2 text-sm">Appliquer suggestion</button>}
            <button onClick={runUrlPipeline} disabled={busy==='pipeline' || !sourceUrl.trim()} className="inline-flex items-center gap-2 rounded bg-emerald-600 px-3 py-2 text-sm text-white disabled:opacity-50"><Send className="h-4 w-4" />Lancer pipeline complet (étapes 1→6)</button>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-sm">Collection RAG
            <select className="mt-1 w-full rounded border px-2 py-2" value={collection} onChange={(e) => setCollection(e.target.value as RagCollection)}>
              <option value="rag_spec">RAG SPEC (M2 règles/composants)</option>
              <option value="rag_cdc">RAG CDC (M1 CDC/références)</option>
            </select>
          </label>
          <label className="text-sm">Module
            <select className="mt-1 w-full rounded border px-2 py-2" value={moduleName} onChange={(e) => setModuleName(e.target.value as 'cdc'|'spec'|'design'|'fab')}>
              <option value="cdc">CDC</option>
              <option value="spec">SPEC</option>
              <option value="design">Design</option>
              <option value="fab">Fab</option>
            </select>
          </label>
          <label className="text-sm">Type document
            <select className="mt-1 w-full rounded border px-2 py-2" value={docType} onChange={(e) => setDocType(e.target.value)}>
              {DOC_TYPES[collection].map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </label>
        </div>
      </section>

      <section className="rounded-lg border bg-card p-4 space-y-4">
        <h2 className="font-semibold">Découpage en plusieurs documents (split par règles)</h2>
        <p className="text-sm text-muted-foreground">À utiliser quand une page contient plusieurs sujets (ex: STM32 CDC + SPEC + Design + Fab). <strong>Ce n&apos;est pas</strong> le &quot;découpage proposé&quot; (chunks internes d&apos;un seul document).</p>
        <div className="grid gap-3 md:grid-cols-2">
          <label className="text-sm">URL à découper (vide = URL Étape 1)
            <input className="mt-1 w-full rounded border px-3 py-2 text-sm" value={splitUrl} onChange={(e)=>setSplitUrl(e.target.value)} placeholder="https://..." />
          </label>
          <div className="text-xs text-muted-foreground rounded border bg-muted/20 p-2">Sortie attendue : <strong>plusieurs documents</strong> (1 par section qui matche une règle), avec statut/qualité/index/smoke selon le bouton utilisé.</div>
        </div>
        <label className="text-sm block">Règles JSON (matching par mots-clés / section heading)
          <textarea className="mt-1 w-full rounded border px-3 py-2 text-xs font-mono" rows={8} value={splitRulesJson} onChange={(e)=>setSplitRulesJson(e.target.value)} />
        </label>
        <div className="flex flex-wrap gap-2">
          <button onClick={ingestSplit} disabled={busy==='split' || !(splitUrl.trim() || sourceUrl.trim())} className="inline-flex items-center gap-2 rounded border px-3 py-2 text-sm disabled:opacity-50"><Send className="h-4 w-4" />Importer URL (découpage par règles)</button>
          <button onClick={runSplitPipeline} disabled={busy==='pipeline-split' || !(splitUrl.trim() || sourceUrl.trim())} className="inline-flex items-center gap-2 rounded bg-emerald-600 px-3 py-2 text-sm text-white disabled:opacity-50"><Send className="h-4 w-4" />Lancer pipeline complet split (règles)</button>
        </div>
      </section>

      {pipelineResult && (<section className="rounded-lg border bg-card p-4 space-y-3"><h2 className="font-semibold">Résultat pipeline (étapes ordonnées)</h2>
        <div className="text-sm text-muted-foreground">Mode: {String(pipelineResult.mode || 'single')} · créés: {String(pipelineResult.createdCount ?? (pipelineResult.duplicate ? 0 : 1))} · ignorés: {String(pipelineResult.skippedCount ?? 0)}</div>
        {Array.isArray(pipelineResult.stages) && (
          <div className="space-y-2">
            {((pipelineResult.stages as Array<Record<string, unknown>> | undefined) || []).map((st: Record<string, unknown>, i: number) => (
              <div key={String(i) + '-' + String(st.name ?? 'stage')} className={"rounded border p-2 text-xs " + (st.status==='error' ? 'border-red-300 bg-red-50' : st.status==='warning' ? 'border-amber-300 bg-amber-50' : st.status==='skipped' ? 'border-gray-300 bg-gray-50' : 'border-green-300 bg-green-50')}>
                <div className="font-medium">{i+1}. {String(st.name ?? '')} — {String(st.status ?? '')} ({String(st.duration_ms ?? 0)} ms)</div>
                <div>{String(st.message ?? '')}</div>
                {st.data ? <pre className="mt-1 whitespace-pre-wrap break-all text-[11px] text-muted-foreground">{JSON.stringify(st.data).slice(0, 1200)}</pre> : null}
              </div>
            ))}
          </div>
        )}{Array.isArray(pipelineResult.created) && pipelineResult.created.length > 0 && (<div className="overflow-auto rounded border"><table className="w-full text-xs"><thead className="bg-muted/40"><tr><th className="p-2 text-left">Section/Doc</th><th className="p-2">Collection</th><th className="p-2">Statut</th><th className="p-2">Qualité</th><th className="p-2">Chunks</th></tr></thead><tbody>{((pipelineResult.created as Array<Record<string, unknown>> | undefined) || []).map((d: Record<string, unknown>)=> (<tr key={String(d.id ?? '')} className="border-t"><td className="p-2">{String(d.title ?? d.heading ?? '')}</td><td className="p-2 text-center">{String(d.collection ?? '')}</td><td className="p-2 text-center">{String(d.status ?? '')}</td><td className="p-2 text-center">{String((d.quality as {score?:unknown} | undefined)?.score ?? '-')}</td><td className="p-2 text-center">{String(d.chunksCount ?? '-')}</td></tr>))}</tbody></table></div>)}{Array.isArray(pipelineResult.smoke) && pipelineResult.smoke.length > 0 && (<div className="space-y-2"><div className="text-sm font-medium">Smoke tests</div>{((pipelineResult.smoke as Array<Record<string, unknown>>)).map((sm: Record<string, unknown>, i: number)=> (<div key={String(sm.id ?? i)} className="rounded border p-2 text-xs"><div className="font-medium">{String(sm.title ?? sm.id ?? 'test')} — {String(sm.passed ?? 0)}/{String(sm.total ?? 0)} OK</div>{Array.isArray(sm.results) && (sm.results as Array<Record<string, unknown>>).map((r: Record<string, unknown>, j: number)=> (<div key={j} className={r.ok ? 'text-green-700' : 'text-amber-700'}>{String(r.ok ? 'OK' : 'KO')} · {String(r.query ?? '')} {r.top_score ? '(score ' + Number(r.top_score as number).toFixed(2) + ')' : ''}</div>))}</div>))}</div>)}{pipelineResult.smoke && !Array.isArray(pipelineResult.smoke) && !!((pipelineResult.smoke as Record<string, unknown>).results) && (<div className="rounded border p-2 text-xs"><div className="font-medium">Smoke test — {(pipelineResult.smoke as {passed?:number;total?:number}).passed}/{(pipelineResult.smoke as {passed?:number;total?:number}).total} OK</div>{(((pipelineResult.smoke as Record<string, unknown>).results) as Array<Record<string, unknown>>).map((r: Record<string, unknown>, i: number)=> (<div key={i} className={r.ok ? 'text-green-700' : 'text-amber-700'}>{String(r.ok ? 'OK' : 'KO')} · {String(r.query ?? '')} {r.top_score ? '(score ' + Number(r.top_score as number).toFixed(2) + ')' : ''}</div>))}</div>)}</section>)}

<section className="rounded-lg border bg-card p-4 space-y-4">
          <h2 className="font-semibold">Étape 2 — Prévisualisation et triage</h2>
          <p className="text-sm text-muted-foreground">Vérifie le contenu récupéré. Nettoie le bruit (menus, footer, texte inutile). Corrige les métadonnées avant d’enregistrer.</p>
          <input className="w-full rounded border px-3 py-2 text-sm" placeholder="Titre du document" value={title} onChange={(e) => setTitle(e.target.value)} />
          <div className="grid gap-3 sm:grid-cols-2">
            <input className="w-full rounded border px-3 py-2 text-sm" placeholder="Composant (ex: NE555) — si applicable" value={component} onChange={(e) => setComponent(e.target.value)} />
            <input className="w-full rounded border px-3 py-2 text-sm" placeholder="Fonction / domaine (ex: alimentation, drc)" value={fn} onChange={(e) => setFn(e.target.value)} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <input className="w-full rounded border px-3 py-2 text-sm" placeholder="Tags (séparés par virgules)" value={tags} onChange={(e) => setTags(e.target.value)} />
            <label className="text-sm">Statut
              <select className="mt-1 w-full rounded border px-2 py-2" value={status} onChange={(e) => setStatus(e.target.value as RagStatus)}>
                {(Object.keys(STATUS_LABELS) as RagStatus[]).map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
              </select>
            </label>
          </div>
          <label className="text-sm block">Contenu extrait (éditable)
            <textarea className="mt-1 w-full rounded border px-3 py-2 text-xs font-mono" rows={14} value={content} onChange={(e) => setContent(e.target.value)} placeholder="Le contenu prévisualisé apparaîtra ici..." />
          </label>
          {(preview?.quality || preview?.chunkPreview?.chunks?.length) ? (
            <div className="rounded border bg-muted/20 p-3 space-y-2">
              {preview?.quality && (
                <div className="text-sm">
                  <span className="font-medium">Qualité ingestion :</span> {preview.quality.score}/100 ({preview.quality.level})
                  {Array.isArray(preview.quality.issues) && preview.quality.issues.length > 0 && <span className="text-amber-700"> · points d’attention: {preview.quality.issues.join(', ')}</span>}
                </div>
              )}
              {preview?.suggestion && <div className="text-xs text-muted-foreground">Suggestion: collection={preview.suggestion.collection}, module={preview.suggestion.module || '-'}, type={preview.suggestion.document_type}, confiance={Math.round((preview.suggestion.confidence||0)*100)}%</div>}
              {preview?.smokeQueries?.length ? <div className="text-xs text-muted-foreground">Smoke tests proposés: {preview.smokeQueries.join(' | ')}</div> : null}
              <div className="text-sm font-medium">Découpage interne proposé ({preview.chunkPreview?.count || 0} chunk(s)) — <span className="font-normal text-muted-foreground">chunks à l&apos;intérieur d&apos;1 seul document (pas plusieurs fichiers)</span></div>
              <div className="max-h-[220px] overflow-auto space-y-2">
                {(preview.chunkPreview?.chunks || []).map((c: ChunkPreviewItem) => (
                  <div key={c.index} className="rounded border bg-background p-2">
                    <div className="text-[11px] text-muted-foreground">#{c.index} · {c.section} · {c.chars} car.</div>
                    <div className="text-xs mt-1 whitespace-pre-wrap">{c.preview}{c.chars > 220 ? '…' : ''}</div>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
          <div className="flex flex-wrap gap-2 items-center">
            <button onClick={ingestCurrent} disabled={busy==='ingest' || !title.trim() || content.trim().length < 40} className="inline-flex items-center gap-2 rounded bg-green-600 px-3 py-2 text-sm text-white disabled:opacity-50"><CheckCircle2 className="h-4 w-4" />Étape 3 — Enregistrer dans la BDD locale RAG</button>
            <span className="text-xs text-muted-foreground">Enregistre dans `rag_data/{collection}/...`</span>
          </div>
        </section>

      <section className="rounded-lg border bg-card p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold">Étape 4 — Indexation & administration des documents</h2>
            <p className="text-sm text-muted-foreground">Vérifie les documents, ajuste le statut, puis reconstruis l’index de chaque collection avant le test RAG.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={loadAll} disabled={loading} className="inline-flex items-center gap-2 rounded border px-3 py-2 text-sm disabled:opacity-50"><RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />Recharger</button>
            <button onClick={bulkValidateVisible} disabled={busy==='bulk-validate'} className="inline-flex items-center gap-2 rounded border px-3 py-2 text-sm disabled:opacity-50"><CheckCircle2 className="h-4 w-4" />Valider brouillons (vue)</button>
            <button onClick={bulkValidateAndRebuild} disabled={busy==='bulk-auto'} className="inline-flex items-center gap-2 rounded border px-3 py-2 text-sm disabled:opacity-50"><CheckCircle2 className="h-4 w-4" />Valider + reconstruire 2 index</button>
            <button onClick={() => rebuildIndex('rag_cdc')} disabled={busy==='rebuild-rag_cdc'} className="inline-flex items-center gap-2 rounded border px-3 py-2 text-sm disabled:opacity-50"><Database className="h-4 w-4" />Reconstruire index rag_cdc</button>
            <button onClick={() => rebuildIndex('rag_spec')} disabled={busy==='rebuild-rag_spec'} className="inline-flex items-center gap-2 rounded border px-3 py-2 text-sm disabled:opacity-50"><Database className="h-4 w-4" />Reconstruire index rag_spec</button>
            <button onClick={rebuildBoth} disabled={busy==='rebuild-both'} className="inline-flex items-center gap-2 rounded border px-3 py-2 text-sm disabled:opacity-50"><Database className="h-4 w-4" />Reconstruire les 2 index</button>
            <button onClick={resetRagAll} disabled={busy==='reset-rag'} className="inline-flex items-center gap-2 rounded border border-red-300 px-3 py-2 text-sm text-red-700 disabled:opacity-50">Reset complet RAG</button>
          </div>
        </div>

        <div className="rounded border bg-muted/20 p-3 text-xs text-muted-foreground space-y-1">
          <div><span className="font-medium text-foreground">Statut docs/index :</span></div>
          <div>
            RAG CDC: {ragStatus?.collections?.rag_cdc?.total ?? 0} docs (utilisables: {ragStatus?.collections?.rag_cdc?.activeOrReviewed ?? 0}) · index: {ragStatus?.collections?.rag_cdc?.index?.exists ? `${ragStatus.collections.rag_cdc.index.count} chunk(s)` : 'absent'}
            {(ragStatus?.collections?.rag_cdc?.activeOrReviewed ?? 0) > 0 && (!ragStatus?.collections?.rag_cdc?.index?.exists || (ragStatus?.collections?.rag_cdc?.index?.count ?? 0) === 0) && <span className="ml-2 text-amber-700">⚠ index à reconstruire</span>}
          </div>
          <div>
            RAG SPEC: {ragStatus?.collections?.rag_spec?.total ?? 0} docs (utilisables: {ragStatus?.collections?.rag_spec?.activeOrReviewed ?? 0}) · index: {ragStatus?.collections?.rag_spec?.index?.exists ? `${ragStatus.collections.rag_spec.index.count} chunk(s)` : 'absent'}
            {(ragStatus?.collections?.rag_spec?.activeOrReviewed ?? 0) > 0 && (!ragStatus?.collections?.rag_spec?.index?.exists || (ragStatus?.collections?.rag_spec?.index?.count ?? 0) === 0) && <span className="ml-2 text-amber-700">⚠ index à reconstruire</span>}
          </div>
          <div className="text-muted-foreground">(après validation/rejet/suppression/re-découpage : reconstruire l’index de la collection)</div>
        </div>
        <div className="grid gap-3 sm:grid-cols-4">
          <select className="rounded border px-2 py-2 text-sm" value={listCollection} onChange={(e) => setListCollection(e.target.value as 'all' | RagCollection)}>
            <option value="all">Toutes les collections</option>
            <option value="rag_cdc">RAG CDC</option>
            <option value="rag_spec">RAG SPEC</option>
          </select>
          <input className="rounded border px-3 py-2 text-sm" placeholder="Filtrer par titre, tag, composant..." value={search} onChange={(e) => setSearch(e.target.value)} />
          <select className="rounded border px-2 py-2 text-sm" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">Tous les statuts</option>
            <option value="draft">Brouillon</option>
            <option value="reviewed">Validé</option>
            <option value="active">Actif</option>
            <option value="rejected">Rejeté</option>
          </select>
          <div className="text-xs text-muted-foreground self-center">{filteredDocs.length} affiché(s) / {docs.length} chargé(s){loading ? ' (chargement...)' : ''}</div>
        </div>

        <div className="max-h-[420px] overflow-auto rounded border">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-muted/60 text-left">
              <tr>
                <th className="p-2">Document</th>
                <th className="p-2">Type</th>
                <th className="p-2">Statut</th>
                <th className="p-2">Source</th>
                <th className="p-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredDocs.map((d) => (
                <tr key={String(d.id ?? '')} className="border-t align-top">
                  <td className="p-2">
                    <div className="font-medium">{d.title}</div>
                    <div className="text-xs text-muted-foreground">{d.component || d.function || '—'} {d.tags?.length ? `· ${d.tags.slice(0,4).join(', ')}` : ''}</div>
                    <div className="text-[11px] text-muted-foreground font-mono">{d.normalized_path}</div>
                  </td>
                  <td className="p-2 text-xs">{DOC_TYPES[d.collection].find(t=>t.value===d.document_type)?.label || d.document_type}</td>
                  <td className="p-2"><span className={`rounded px-2 py-0.5 text-xs ${d.status==='active'||d.status==='reviewed' ? 'bg-green-100 text-green-800' : d.status==='rejected' ? 'bg-red-100 text-red-800' : 'bg-gray-100 text-gray-700'}`}>{STATUS_LABELS[d.status]}</span></td>
                  <td className="p-2 text-xs max-w-[240px] truncate" title={d.source_url || d.source || ''}>{d.source_url || d.source || '—'}</td>
                  <td className="p-2">
                    <div className="flex flex-wrap gap-1">
                      <button className="rounded border px-2 py-1 text-xs" disabled={busy===`preview:${String(d.id ?? '')}`} onClick={() => openPreviewDoc(d.id)}>Prévisualiser</button>
                      <button className="rounded border px-2 py-1 text-xs" disabled={busy===`status:${String(d.id ?? '')}`} onClick={() => setDocStatus(d.id, 'reviewed')}>Valider</button>
                      <button className="rounded border px-2 py-1 text-xs" disabled={busy===`rechunk:${String(d.id ?? '')}`} onClick={() => rechunkDoc(d.id)}>Re-découper</button>
                      <button className="rounded border px-2 py-1 text-xs" disabled={busy===`smoke:${String(d.id ?? '')}`} onClick={() => smokeDoc(d.id)}>Smoke test</button>
                      <button className="rounded border px-2 py-1 text-xs" disabled={busy===`status:${String(d.id ?? '')}`} onClick={() => setDocStatus(d.id, 'active')}>Activer</button>
                      <button className="rounded border px-2 py-1 text-xs" disabled={busy===`status:${String(d.id ?? '')}`} onClick={() => setDocStatus(d.id, 'rejected')}>Rejeter</button>
                      <button className="rounded border border-red-300 px-2 py-1 text-xs text-red-700" disabled={busy===`delete:${String(d.id ?? '')}`} onClick={() => deleteDoc(d.id, d.title)}>Supprimer</button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredDocs.length === 0 && <tr><td className="p-4 text-sm text-muted-foreground" colSpan={5}>Aucun document pour ce filtre. ({docs.length} document(s) chargés au total — filtre collection: {listCollection}, statut: {statusFilter}{search.trim() ? `, recherche: \"${search.trim()}\"` : ''})</td></tr>}
            </tbody>
          </table>
        </div>

        {previewDoc && (
          <div className="rounded border bg-muted/20 p-4 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold">Prévisualisation / édition métadonnées</h3>
                <div className="text-xs text-muted-foreground font-mono">{previewDoc.path}</div>
              </div>
              <div className="flex gap-2">
                <button className="rounded border px-3 py-1.5 text-sm" disabled={busy===`rechunk:${previewDoc.meta?.id}`} onClick={() => rechunkDoc(previewDoc.meta.id)}>Re-découper</button>
                <button className="rounded border px-3 py-1.5 text-sm" onClick={() => { setPreviewDoc(null); setEditMeta(null); }}>Fermer</button>
              </div>
            </div>

            {editMeta && (
              <div className="grid gap-3 md:grid-cols-2">
                <label className="text-sm">Titre
                  <input className="mt-1 w-full rounded border px-2 py-2" value={editMeta.title || ''} onChange={(e)=>setEditMeta((m)=>({ ...((m ?? {}) as Record<string, unknown>), title:e.target.value }) as EditMeta)} />
                </label>
                <label className="text-sm">Statut
                  <select className="mt-1 w-full rounded border px-2 py-2" value={editMeta.status || 'draft'} onChange={(e)=>setEditMeta((m)=>({ ...((m ?? {}) as Record<string, unknown>), status:e.target.value as RagStatus }) as EditMeta)}>
                    <option value="draft">Brouillon</option>
                    <option value="reviewed">Validé</option>
                    <option value="active">Actif</option>
                    <option value="rejected">Rejeté</option>
                  </select>
                </label>
                <label className="text-sm">Module
                  <select className="mt-1 w-full rounded border px-2 py-2" value={String(editMeta.module || '')} onChange={(e)=>setEditMeta((m)=>({ ...((m ?? {}) as Record<string, unknown>), module:e.target.value }) as EditMeta)}>
                    <option value="">(non défini)</option>
                    <option value="cdc">cdc</option>
                    <option value="spec">spec</option>
                    <option value="design">design</option>
                    <option value="fab">fab</option>
                  </select>
                </label>
                <label className="text-sm">Composant
                  <input className="mt-1 w-full rounded border px-2 py-2" value={editMeta.component || ''} onChange={(e)=>setEditMeta((m)=>({ ...((m ?? {}) as Record<string, unknown>), component:e.target.value }) as EditMeta)} />
                </label>
                <label className="text-sm">Fonction
                  <input className="mt-1 w-full rounded border px-2 py-2" value={editMeta.function || ''} onChange={(e)=>setEditMeta((m)=>({ ...((m ?? {}) as Record<string, unknown>), function:e.target.value }) as EditMeta)} />
                </label>
                <label className="text-sm">Source
                  <input className="mt-1 w-full rounded border px-2 py-2" value={editMeta.source || ''} onChange={(e)=>setEditMeta((m)=>({ ...((m ?? {}) as Record<string, unknown>), source:e.target.value }) as EditMeta)} />
                </label>
                <label className="text-sm md:col-span-2">URL source
                  <input className="mt-1 w-full rounded border px-2 py-2" value={editMeta.source_url || ''} onChange={(e)=>setEditMeta((m)=>({ ...((m ?? {}) as Record<string, unknown>), source_url:e.target.value }) as EditMeta)} />
                </label>
                <label className="text-sm md:col-span-2">Tags (virgules)
                  <input className="mt-1 w-full rounded border px-2 py-2" value={editMeta.tagsText || ''} onChange={(e)=>setEditMeta((m)=>({ ...((m ?? {}) as Record<string, unknown>), tagsText:e.target.value }) as EditMeta)} />
                </label>
                <div className="md:col-span-2 flex gap-2 items-center">
                  <button className="rounded bg-blue-600 px-3 py-2 text-sm text-white disabled:opacity-50" disabled={busy==='save-meta'} onClick={savePreviewMeta}>Enregistrer métadonnées</button>
                  <span className="text-xs text-muted-foreground">{String(previewDoc.meta?.collection ?? '')} · {String(previewDoc.meta?.document_type ?? '')} · qualité: {String((previewDoc.meta as unknown as Record<string, unknown>)?.quality_score ?? '-')} · smoke: {Array.isArray((previewDoc.meta as unknown as Record<string, unknown>)?.smoke_tests) ? `${(((previewDoc.meta as unknown as Record<string, unknown>).smoke_tests as Array<{ok?:boolean}>)).filter((x)=>Boolean(x.ok)).length}/${(((previewDoc.meta as unknown as Record<string, unknown>).smoke_tests as Array<unknown>)).length}` : '-'} · id: {String(previewDoc.meta?.id ?? '')}</span>
                </div>
              </div>
            )}

            <div>
              <div className="text-sm font-medium mb-2">Contenu normalisé (utilisé pour le RAG)</div>
              <pre className="max-h-[420px] overflow-auto whitespace-pre-wrap rounded border bg-background p-3 text-xs leading-relaxed">{previewDoc.content}</pre>
            </div>
          </div>
        )}
      </section>

      <section className="grid gap-6 xl:grid-cols-2">
        <div className="rounded-lg border bg-card p-4 space-y-3">
          <h2 className="font-semibold flex items-center gap-2"><Search className="h-4 w-4" /> Étape 5 — Tester la recherche RAG (validation finale)</h2>
          <div className="text-sm text-muted-foreground space-y-1">
            <p><strong>Ordre logique :</strong></p>
            <p>1) Le doc doit être <strong>Validé/Actif</strong> (Étape 4).</p>
            <p>2) <strong>Reconstruire l’index</strong> de la collection concernée (<code>rag_cdc</code> / <code>rag_spec</code>) ou cliquer <strong>Reconstruire les 2 index</strong>.</p>
            <p>3) Lancer un <strong>Smoke test</strong> sur le document (bouton dans la liste) : il doit remonter en top résultat.</p>
            <p>4) Faire une <strong>recherche manuelle</strong> ici avec une vraie question métier (ex. “STM32 HSE crystal load capacitor”).</p>
            <p>5) Si résultat mauvais : corriger métadonnées/contenu → <strong>Re-découper</strong> si besoin → Rebuild index → Re-tester.</p>
          </div>
          <div className="flex gap-2">
            <input className="w-full rounded border px-3 py-2 text-sm" placeholder="Ex: règle DRC clearance JLCPCB, pull-up I2C..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
            <button onClick={runSearch} disabled={busy==='search' || !searchQuery.trim()} className="rounded border px-3 py-2 text-sm">Rechercher</button>
          </div>
          <div className="space-y-2 max-h-[280px] overflow-auto">
            {searchHits.map((h, i) => (
              <div key={i} className="rounded border p-2 text-xs">
                <div className="font-medium">{h.document?.title} <span className="text-muted-foreground">(score {h.score})</span></div>
                <div className="text-muted-foreground">{h.chunk?.source_path} · {h.chunk?.section}</div>
                <div className="mt-1 whitespace-pre-wrap">{String(h.chunk?.content ?? '')}</div>
              </div>
            ))}
            {searchHits.length === 0 && <div className="text-xs text-muted-foreground">Aucun résultat. Vérifie que le document est Validé/Actif et que l’index est reconstruit.</div>}
          </div>
        </div>

        <div className="rounded-lg border bg-card p-4 space-y-3">
          <h2 className="font-semibold flex items-center gap-2"><BookOpen className="h-4 w-4" /> Sources recommandées (clic = pré-remplir)</h2>
          <p className="text-sm text-muted-foreground">Sources utiles pour alimenter les règles d’art et références CDC. Pour les contenus payants (IPC complet), enregistrer une synthèse interne, pas une copie brute protégée.</p>
          <div className="space-y-2 max-h-[360px] overflow-auto">
            {SOURCES.map((s) => (
              <div key={s.url} className="rounded border p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <a className="text-sm font-medium text-blue-700 underline" href={s.url} target="_blank" rel="noreferrer">{s.name}</a>
                    <div className="text-xs text-muted-foreground mt-1">{s.use}</div>
                    <div className="text-[11px] mt-1"><span className="font-medium">{s.collection === 'rag_spec' ? 'RAG SPEC' : 'RAG CDC'}</span> · module {s.module.toUpperCase()} · {DOC_TYPES[s.collection].find(t=>t.value===s.type)?.label || s.type}</div>
                  </div>
                  <button className="rounded border px-2 py-1 text-xs whitespace-nowrap" onClick={() => prefillSource(s)}>Pré-remplir</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

