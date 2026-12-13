// MGF - Moteur Generateur de Flux (Phase A1).
// Fan-out du CDC technique vers 3 fournisseurs LLM distincts, validation des
// netlists candidates et selection deterministe. Aucune ecriture plateau.
import { callGroq, listProviderNames } from '@/lib/ai/groq-client';
import type { GroqMessage } from '@/lib/ai/types';
import { validateLlmNetlist } from '@/lib/pcb/design/design-engine';
import type { Design1 } from '@/lib/pcb/design/types';

export const MGF_TARGET_PROVIDERS = 3;
export const MGF_MAX_CDC_CHARS = 3500;

export interface MfgPlacementPoint {
  ref: string;
  xMm: number;
  yMm: number;
  rotationDeg: number;
}

export interface MfgNetlistCandidate {
  id: string;
  provider: string;
  model: string;
  netlist: Design1['netlist'];
  proposedPlacement?: MfgPlacementPoint[];
  valid: boolean;
  validationErrors: string[];
  score?: number;
  judgeScore?: number;
  rationale?: string;
  rawContent?: string;
  error?: string;
}

export interface MfgPlacementProposal {
  board: { originX: number; originY: number; widthMm: number; heightMm: number };
  components: Array<{ ref: string; xMm: number; yMm: number; rotationDeg: number }>;
}

export interface MfgGenerateResult {
  runId: string;
  projectId: string;
  generatedAt: string;
  candidates: MfgNetlistCandidate[];
  selectedId: string | null;
  justification: string;
  judgeError?: string;
  placement?: MfgPlacementProposal | null;
  degraded: boolean;
  degradedReasons: string[];
}

export interface MfgRagHit {
  collection: 'rag_spec' | 'rag_cdc';
  title: string;
  section: string;
  content: string;
  score: number;
}

export interface MfgDeps {
  callLlm?: (
    provider: string,
    messages: GroqMessage[],
  ) => Promise<{ content: string; model: string; provider: string }>;
  availableProviders?: string[];
  searchRag?: (
    collection: 'rag_spec' | 'rag_cdc',
    query: string,
    limit?: number,
  ) => Promise<MfgRagHit[]>;
  judgeProvider?: string;
}

const EMPTY_NETLIST: Design1['netlist'] = {
  components: [],
  nets: [],
  connections: [],
  notes: [],
};

/** Choisit jusqu'a `count` fournisseurs distincts : PARTIVA_MGF_PROVIDERS si defini, sinon les disponibles. */
export function pickMfgProviders(
  available: string[],
  requested?: string,
  count = MGF_TARGET_PROVIDERS,
): string[] {
  const wanted = (requested ?? process.env.PARTIVA_MGF_PROVIDERS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const ordered = wanted.length > 0 ? wanted.filter((n) => available.includes(n)) : available;
  const unique: string[] = [];
  for (const name of ordered) if (!unique.includes(name)) unique.push(name);
  return unique.slice(0, count);
}

export const MGF_STRICT_COMPONENTS_RULE =
  'REGLE STRICTE : conserve exactement les memes references de composants (aucun ajout, aucune suppression, meme nombre). Tu peux seulement optimiser leurs emplacements et leurs connexions.';

export function buildMfgNetlistPrompt(cdcTechnique: string, allowedRefs?: string[]): string {
  return [
    'Tu es un ingenieur electronique.',
    'Genere un DESIGN1 JSON minimal a partir du CDC technique ci-dessous.',
    `CDC technique:\n${cdcTechnique.slice(0, MGF_MAX_CDC_CHARS)}`,
    ...(allowedRefs && allowedRefs.length > 0
      ? [
          MGF_STRICT_COMPONENTS_RULE,
          `References autorisees (${allowedRefs.length}) : ${allowedRefs.join(', ')}`,
        ]
      : []),
    'Propose aussi des emplacements optimises (xMm/yMm/rotationDeg) pour ces composants, dans les limites du plateau.',
    'Reponds UNIQUEMENT en JSON valide:',
    '{"components":[{"ref":"U1","name":"...","value":"...","footprint":"...","role":"..."}],"nets":[{"name":"VCC","type":"power","pins":["U1.8","C1.1"]}],"placement":[{"ref":"U1","xMm":10,"yMm":10,"rotationDeg":0}],"notes":["..."]}',
  ].join('\n');
}

/** Extrait l'objet JSON d'une sortie LLM : fences markdown et texte autour retires. */
export function extractJsonObject(content: string): string {
  let s = content.trim();
  const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence?.[1]) s = fence[1].trim();
  const start = s.indexOf('{');
  const end = s.lastIndexOf('}');
  if (start >= 0 && end > start) s = s.slice(start, end + 1);
  return s;
}

/** Parse strict : null si le JSON ou la forme netlist est invalide (aucun fallback). */
export function parseMfgNetlist(content: string): Design1['netlist'] | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(extractJsonObject(content));
  } catch {
    return null;
  }
  const obj = (parsed ?? {}) as { components?: unknown; nets?: unknown; notes?: unknown };
  if (!Array.isArray(obj.components) || !Array.isArray(obj.nets)) return null;

  const components = obj.components.map((c) => {
    const x = (c ?? {}) as Record<string, unknown>;
    return {
      ref: String(x.ref ?? ''),
      name: String(x.name ?? ''),
      value: x.value ? String(x.value) : undefined,
      footprint: x.footprint ? String(x.footprint) : undefined,
      role: x.role ? String(x.role) : undefined,
    };
  });
  const nets = obj.nets.map((n) => {
    const x = (n ?? {}) as Record<string, unknown>;
    return {
      name: String(x.name ?? 'NET'),
      type: typeof x.type === 'string' ? (x.type as Design1['netlist']['nets'][number]['type']) : undefined,
      pins: Array.isArray(x.pins) ? x.pins.map(String) : [],
    };
  });
  const connections = nets.flatMap((n) => {
    const out: Design1['netlist']['connections'] = [];
    for (let i = 0; i < n.pins.length - 1; i++) {
      const from = n.pins[i];
      const to = n.pins[i + 1];
      if (from && to) out.push({ from, to, net: n.name });
    }
    return out;
  });
  const notes = Array.isArray(obj.notes) ? obj.notes.map(String) : [];
  return { components, nets, connections, notes };
}

/**
 * Parse optionnel du placement propose par une IA : refs autorisees seulement,
 * dedoublees, coordonnees numeriques exigees. Retourne [] si absent/invalide.
 */
export function parseMfgProposedPlacement(
  content: string,
  allowedRefs?: string[],
): MfgPlacementPoint[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    return [];
  }
  const arr = (parsed as { placement?: unknown } | null)?.placement;
  if (!Array.isArray(arr)) return [];
  const allowed = allowedRefs ? new Set(allowedRefs.map((r) => r.toUpperCase())) : null;
  const seen = new Set<string>();
  const out: MfgPlacementPoint[] = [];
  for (const item of arr) {
    const x = (item ?? {}) as Record<string, unknown>;
    const ref = String(x.ref ?? '').toUpperCase();
    if (!ref || seen.has(ref) || (allowed && !allowed.has(ref))) continue;
    const xMm = Number(x.xMm);
    const yMm = Number(x.yMm);
    if (!Number.isFinite(xMm) || !Number.isFinite(yMm)) continue;
    seen.add(ref);
    out.push({
      ref,
      xMm,
      yMm,
      rotationDeg: Number.isFinite(Number(x.rotationDeg)) ? Number(x.rotationDeg) : 0,
    });
  }
  return out;
}

/**
 * Score deterministe : validite d'abord (100), puis completude plafonnee
 * (composants et nets, max 25 chacun). Un candidat invalide vaut 0.
 */
export function scoreMfgCandidate(c: MfgNetlistCandidate): number {
  if (!c.valid) return 0;
  return 100 + Math.min(c.netlist.components.length, 25) + Math.min(c.netlist.nets.length, 25);
}

export interface MfgJudgeVerdict {
  scores: Array<{ candidateId: string; score: number; rationale: string }>;
  selectedId: string;
  justification: string;
}

export function buildMfgJudgePrompt(
  cdcTechnique: string,
  candidates: MfgNetlistCandidate[],
  hits: MfgRagHit[],
): string {
  return [
    'Tu es un juge technique. Compare les netlists candidates et la documentation RAG.',
    `CDC technique:\n${cdcTechnique.slice(0, 2000)}`,
    '',
    'CANDIDATS:',
    ...candidates.map(
      (c) =>
        `- ${c.id} (${c.provider}): ${c.netlist.components.length} composants, ${c.netlist.nets.length} nets; composants: ${c.netlist.components
          .map((x) => `${x.ref} ${x.name}`)
          .join(', ')
          .slice(0, 400)}`,
    ),
    '',
    'RAG:',
    ...(hits.length
      ? hits.map(
          (h) =>
            `- [${h.collection}] ${h.title} (${h.section}): ${h.content.replace(/\s+/g, ' ').slice(0, 300)}`,
        )
      : ['(aucun)']),
    '',
    'Reponds UNIQUEMENT en JSON: {"scores":[{"candidateId":"cand-1","score":0,"rationale":"..."}],"selectedId":"cand-1","justification":"..."}',
  ].join('\n');
}

/** Parse strict de la reponse du juge : null si JSON ou forme invalide. */
export function parseMfgJudgeVerdict(content: string): MfgJudgeVerdict | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    return null;
  }
  const obj = (parsed ?? {}) as { scores?: unknown; selectedId?: unknown; justification?: unknown };
  if (typeof obj.selectedId !== 'string' || !Array.isArray(obj.scores)) return null;
  const scores = obj.scores
    .map((s) => {
      const x = (s ?? {}) as Record<string, unknown>;
      return {
        candidateId: String(x.candidateId ?? ''),
        score: typeof x.score === 'number' ? x.score : Number(x.score) || 0,
        rationale: String(x.rationale ?? ''),
      };
    })
    .filter((s) => s.candidateId);
  if (scores.length === 0) return null;
  return {
    scores,
    selectedId: obj.selectedId,
    justification: typeof obj.justification === 'string' ? obj.justification : '',
  };
}

async function defaultCallLlm(provider: string, messages: GroqMessage[]) {
  return callGroq(messages, undefined, {
    provider,
    temperature: 0.2,
    responseFormat: 'json_object',
    timeout: 60_000,
  });
}

export async function runMfgGenerate(input: {
  projectId: string;
  cdcTechnique: string;
  /** Regle stricte : si fourni, chaque candidat doit garder exactement ces references. */
  allowedRefs?: string[];
  deps?: MfgDeps;
}): Promise<MfgGenerateResult> {
  const callLlm = input.deps?.callLlm ?? defaultCallLlm;
  const available = input.deps?.availableProviders ?? listProviderNames();
  const providers = pickMfgProviders(available);
  const degradedReasons: string[] = [];
  if (providers.length < MGF_TARGET_PROVIDERS) {
    degradedReasons.push(`fournisseurs disponibles: ${providers.length}/${MGF_TARGET_PROVIDERS}`);
  }

  const runId = `mfg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const generatedAt = new Date().toISOString();
  const base = { runId, projectId: input.projectId, generatedAt };

  if (providers.length === 0) {
    return {
      ...base,
      candidates: [],
      selectedId: null,
      justification: 'Aucun fournisseur LLM disponible.',
      degraded: true,
      degradedReasons,
    };
  }

  const messages: GroqMessage[] = [
    { role: 'user', content: buildMfgNetlistPrompt(input.cdcTechnique, input.allowedRefs) },
  ];
  const settled = await Promise.allSettled(providers.map((p) => callLlm(p, messages)));

  const candidates: MfgNetlistCandidate[] = providers.map((provider, i) => {
    const id = `cand-${i + 1}`;
    const s = settled[i];
    if (!s || s.status === 'rejected') {
      const reason = s?.status === 'rejected' ? s.reason : 'appel absent';
      return {
        id,
        provider,
        model: '?',
        netlist: EMPTY_NETLIST,
        valid: false,
        validationErrors: [reason instanceof Error ? reason.message : String(reason)],
        error: reason instanceof Error ? reason.message : String(reason),
      };
    }
    const netlist = parseMfgNetlist(s.value.content);
    if (!netlist) {
      const rawContent = s.value.content.slice(0, 500);
      console.warn('[MGF][PARSE][INVALID_JSON]', { provider, rawContent });
      return {
        id,
        provider,
        model: s.value.model,
        netlist: EMPTY_NETLIST,
        valid: false,
        validationErrors: ['JSON netlist invalide'],
        rawContent,
      };
    }
    const v = validateLlmNetlist(netlist);
    // Regle stricte : meme ensemble de references que la reference (ni ajout ni suppression).
    const allowed = input.allowedRefs?.map((r) => r.toUpperCase());
    const refs = netlist.components.map((c) => c.ref.toUpperCase());
    const extras = allowed ? refs.filter((r) => !allowed.includes(r)) : [];
    const missing = allowed ? allowed.filter((r) => !refs.includes(r)) : [];
    const strictErrors =
      extras.length > 0 || missing.length > 0
        ? [
            `composants modifies (ajout: ${extras.join(',') || '-'} ; suppression: ${missing.join(',') || '-'})`,
          ]
        : [];
    return {
      id,
      provider,
      model: s.value.model,
      netlist,
      proposedPlacement: parseMfgProposedPlacement(s.value.content, allowed),
      valid: v.ok && strictErrors.length === 0,
      validationErrors: [...(v.ok ? [] : [v.reason ?? 'netlist invalide']), ...strictErrors],
    };
  });

  for (const c of candidates) c.score = scoreMfgCandidate(c);

  // Tri stable : a score egal, l'ordre des fournisseurs departage.
  const deterministic = candidates
    .filter((c) => c.valid)
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))[0];
  let selected = deterministic;
  let justification = deterministic
    ? `Selection deterministe: ${deterministic.provider} (score ${deterministic.score}).`
    : 'Aucun candidat valide.';
  let judgeError: string | undefined;

  // Phase A2 - IA juge assistee du RAG (jamais bloquante).
  const validCandidates = candidates.filter((c) => c.valid);
  if (validCandidates.length > 0) {
    const searchRag = input.deps?.searchRag;
    if (searchRag) {
      try {
        const query = input.cdcTechnique.slice(0, 300);
        const [specHits, cdcHits] = await Promise.all([
          searchRag('rag_spec', query, 5),
          searchRag('rag_cdc', query, 3),
        ]);
        const judgeProvider =
          input.deps?.judgeProvider ??
          process.env.PARTIVA_MGF_JUDGE_PROVIDER?.trim() ??
          available.find((p) => !providers.includes(p)) ??
          providers[0];
        if (!judgeProvider) throw new Error('aucun fournisseur pour le juge');
        const raw = await callLlm(judgeProvider, [
          { role: 'user', content: buildMfgJudgePrompt(input.cdcTechnique, validCandidates, [...specHits, ...cdcHits]) },
        ]);
        const verdict = parseMfgJudgeVerdict(raw.content);
        if (!verdict) {
          judgeError = 'JSON juge invalide';
        } else {
          for (const s of verdict.scores) {
            const c = candidates.find((x) => x.id === s.candidateId);
            if (c) {
              c.judgeScore = s.score;
              c.rationale = s.rationale;
            }
          }
          const chosen = validCandidates.find((c) => c.id === verdict.selectedId);
          if (chosen) {
            selected = chosen;
            justification = verdict.justification || `Juge: ${chosen.id}`;
          } else {
            judgeError = `juge: selectedId inconnu (${verdict.selectedId})`;
          }
        }
      } catch (e) {
        judgeError = e instanceof Error ? e.message : 'juge indisponible';
      }
      if (judgeError) degradedReasons.push('juge RAG en echec');
    }
  }
  if (!selected) degradedReasons.push('aucun candidat valide');

  return {
    ...base,
    candidates,
    selectedId: selected?.id ?? null,
    justification,
    judgeError,
    degraded: degradedReasons.length > 0,
    degradedReasons,
  };
}
