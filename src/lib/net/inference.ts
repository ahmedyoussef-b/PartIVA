// LOT 3 / E.3-m — Connection Inference.
// RAG + garde anti-concurrence (budget), jamais de valeur inventée :
// LED mapping et LDO absent sont tracés en needs_review (D-NET-LED-PIN-MAPPING,
// D-NET-LDO-ABSENT-GRAPH). Les connexions déjà approuvées du graphe sont
// conservées telles quelles (CDC §2.1).

import type { Design1 } from '@/lib/pcb/design/types';
import { callLlmWithRotation } from '@/lib/ai/groq-client';
import { searchRag } from '@/lib/rag/store';
import { acquireLlmGuard, hashKey } from '@/lib/utils/llm-guard';
import { NEEDS_REVIEW, type ElectricalGraph } from './graph';
import type { NormalizedProject } from './integration';
import { normalizePinAliases } from './pin-mapping';

export interface Evidence {
  source: 'graph' | 'rag' | 'llm';
  detail: string;
}

export interface ConnectionCandidate {
  id: string;
  net: string;
  pins: string[];
  evidence: Evidence[];
  status: 'proposed' | 'needs_review';
}

export interface InferenceReview {
  type: 'led_pin_mapping' | 'ldo_absent' | 'voltage_absent';
  detail: string;
  status: typeof NEEDS_REVIEW;
}

export interface InferenceInput {
  projectId: string;
  graph: ElectricalGraph;
  normalized: NormalizedProject;
  design: Design1;
  projectDescription?: string;
  useLlm?: boolean;
}

export interface InferenceResult {
  candidates: ConnectionCandidate[];
  ragHits: Array<{ title: string; section: string; score: number }>;
  guard: { key: string; acquired: boolean };
  needsReview: InferenceReview[];
  source: 'llm' | 'graph';
  llmAttempted: boolean;
  llmProvider: string | null;
  llmModel: string | null;
  llmParseOk: boolean | null;
  llmRawNetCount: number | null;
  llmSkippedExistingCount: number | null;
  llmParseError: string | null;
}

/** Infère des candidats de connexion, avec preuve par candidat. */
export async function inferConnections(input: InferenceInput): Promise<InferenceResult> {
  const { projectId, graph, design } = input;
  const guardKey = `pcb:infer:${hashKey(projectId + graph.components.map((c) => c.reference).join(','))}`;
  const guard = acquireLlmGuard(guardKey);

  const needsReview: InferenceReview[] = [];
  const ragHits: Array<{ title: string; section: string; score: number }> = [];
  let ragContext = '';
  try {
    const spec = await searchRag(
      'rag_spec',
      'netlist connection inference decoupling power ground LED',
      5,
    );
    const cdc = await searchRag('rag_cdc', 'LED flasher circuit connections resistor MCU', 3);
    for (const h of [...spec, ...cdc]) {
      ragHits.push({ title: h.document.title, section: h.chunk.section, score: h.score });
    }
    ragContext = [...spec, ...cdc]
      .map((h) => `- ${h.document.title} (${h.chunk.section}): ${h.chunk.content.slice(0, 200)}`)
      .join('\n');
  } catch {
    // RAG non bloquant.
  }

  // Candidats de base = connexions déjà présentes dans le graphe (source A).
  const candidates: ConnectionCandidate[] = graph.nets.map((net, i) => {
    const rawPins = net.member_pin_ids.map((id) => id.split(':').slice(2).join('.'));
    const norm = normalizePinAliases(rawPins);
    return {
      id: `infer:${projectId}:${i}`,
      net: net.net_name,
      pins: norm.pins,
      evidence: [
        { source: 'graph', detail: net.origin },
        ...(norm.mappings.length > 0
          ? [
              {
                source: 'graph' as const,
                detail: `pin_mapping: ${norm.mappings.map((m) => `${m.from}->${m.to}`).join(', ')} (${norm.mappings[0]!.source})`,
              },
            ]
          : []),
        ...(ragHits.length ? [{ source: 'rag' as const, detail: ragHits[0]!.title }] : []),
      ],
      status: 'proposed',
    };
  });

  let source: 'llm' | 'graph' = 'graph';
  let llmAttempted = false;
  let llmProvider: string | null = null;
  let llmModel: string | null = null;
  let llmParseOk: boolean | null = null;
  let llmRawNetCount: number | null = null;
  let llmSkippedExistingCount: number | null = null;
  let llmParseError: string | null = null;
  if (guard.ok && input.useLlm !== false) {
    llmAttempted = true;
    try {
      const prompt = [
        'Tu es un ingénieur électronique. Infère les connexions candidates du circuit.',
        `Composants : ${graph.components.map((c) => c.reference).join(', ')}`,
        `Nets existants : ${graph.nets.map((n) => n.net_name + '[' + n.member_pin_ids.join(',') + ']').join(' | ')}`,
        `Description : ${(input.projectDescription ?? design.specSummary?.description ?? '').slice(0, 1500)}`,
        `Contexte RAG : ${ragContext.slice(0, 2000)}`,
        'Réponds UNIQUEMENT en JSON : {"nets":[{"name":"...","pins":["U1.8","C2.1"]}]}',
        'Ne modifie pas les connexions déjà fournies. Ne suppose pas de composant absent.',
        'Propose uniquement des connexions manquantes non listées dans Nets existants. Si aucune, renvoie {"nets":[]}.',
      ].join('\n');
      const llm = await callLlmWithRotation([{ role: 'user', content: prompt }], {
        providers: ['groq', 'gemini', 'cloudflare'],
        maxTokens: 1024,
        temperature: 0,
      });
      llmProvider = llm.provider;
      llmModel = llm.model;
      const parsed = JSON.parse(llm.content) as {
        nets?: Array<{ name?: string; pins?: string[] }>;
      };
      llmParseOk = true;
      const rawNets = Array.isArray(parsed?.nets) ? parsed.nets : [];
      llmRawNetCount = rawNets.length;
      llmSkippedExistingCount = 0;
      source = 'llm';
      for (const candidate of rawNets) {
        if (!candidate?.name || !Array.isArray(candidate.pins)) continue;
        const known = graph.nets.find((n) => n.net_name === candidate.name);
        if (known) {
          llmSkippedExistingCount++;
          continue; // ne jamais écraser une connexion approuvée
        }
        const rawPins = candidate.pins.map(String);
        const norm = normalizePinAliases(rawPins);
        candidates.push({
          id: `infer:${projectId}:llm:${candidate.name}`,
          net: candidate.name,
          pins: norm.pins,
          evidence: [
            { source: 'llm', detail: `${llm.provider}/${llm.model}` },
            ...(norm.mappings.length > 0
              ? [
                  {
                    source: 'graph' as const,
                    detail: `pin_mapping: ${norm.mappings.map((m) => `${m.from}->${m.to}`).join(', ')} (${norm.mappings[0]!.source})`,
                  },
                ]
              : []),
            ...(ragHits.length ? [{ source: 'rag' as const, detail: ragHits[0]!.title }] : []),
          ],
          status: NEEDS_REVIEW,
        });
      }
    } catch (e) {
      // LLM indisponible : les candidats du graphe restent valides.
      llmParseOk = false;
      llmParseError = e instanceof Error ? e.message.slice(0, 200) : 'unknown';
    }
  }
  guard.release();

  // LED mapping symbole (K/A) vs empreinte (1/2).
  // Mapping sourcé (KiCad LED_THT: pad 1 rect=cathode/K, pad 2 circle=anode/A) appliqué
  // aux candidats via normalizePinAliases(). On n'émet needs_review que si un symbole
  // reste sans mapping sourcé.
  const ledRefs = graph.components.filter((c) => /^D/.test(c.reference)).map((c) => c.reference);
  const symbolicFromNets = new Set<string>();
  for (const net of graph.nets) {
    for (const pinId of net.member_pin_ids) {
      const token = pinId.split(':').pop() ?? '';
      const [ref, pname] = token.split('.');
      if (ref && ledRefs.includes(ref) && pname && /^[A-Za-z]+$/.test(pname)) {
        symbolicFromNets.add(`${ref}.${pname}`);
      }
    }
  }
  const numericLedPins = graph.pins.filter(
    (p) => ledRefs.some((ref) => p.component_id.endsWith(':' + ref)) && /^\d+$/.test(p.pin_number),
  );
  if (symbolicFromNets.size > 0 && numericLedPins.length > 0) {
    const unresolved = [...symbolicFromNets].filter(
      (s) => !normalizePinAliases([s]).mappings.length,
    );
    if (unresolved.length > 0) {
      needsReview.push({
        type: 'led_pin_mapping',
        detail: `${unresolved.join(',')} (DESIGN1) vs ${numericLedPins.map((p) => p.pin_number).join(',')} (kicad_mod) — mapping non résolu`,
        status: NEEDS_REVIEW,
      });
    }
    // sinon: tous les symboliques ont un mapping sourcé (appliqué aux candidats) => pas de needs_review.
  }

  if (
    /\bLDO\b/i.test(`${design.specSummary?.description ?? ''} ${input.projectDescription ?? ''}`) &&
    !graph.components.some((c) => /^LDO|U\d+.*ldo/i.test(c.reference))
  ) {
    needsReview.push({
      type: 'ldo_absent',
      detail:
        'LDO mentionné dans la description mais absent du graphe (8 composants) — aucune connexion inférée',
      status: NEEDS_REVIEW,
    });
  }

  if (graph.pins.length > 0 && graph.pins.every((p) => p.voltage_limits === null)) {
    needsReview.push({
      type: 'voltage_absent',
      detail:
        'voltage_limits absent sur toutes les broches (D-NET-PIN-DATA-ABSENT) — compatibilité non vérifiable',
      status: NEEDS_REVIEW,
    });
  }

  return {
    candidates,
    ragHits,
    guard: { key: guardKey, acquired: guard.ok },
    needsReview,
    source,
    llmAttempted,
    llmProvider,
    llmModel,
    llmParseOk,
    llmRawNetCount,
    llmSkippedExistingCount,
    llmParseError,
  };
}
