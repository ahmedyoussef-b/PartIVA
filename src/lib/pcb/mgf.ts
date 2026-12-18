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

export interface MfgReferenceComponent {
  ref: string;
  name: string;
  value?: string;
  footprint?: string;
}

export interface MfgCurrentComponent {
  ref: string;
  name: string;
  xMm: number | null;
  yMm: number | null;
  rotationDeg: number | null;
  status?: string;
}

export interface MfgCurrentState {
  board?: { originX: number; originY: number; widthMm: number; heightMm: number };
  components: MfgCurrentComponent[];
  nets?: Array<{ name: string; pins: string[] }>;
}

/** Regles d'optimisation determinées, fournies aux IA pour un placement direct. */
export const MGF_PLACEMENT_RULES = [
  'Connecteurs et composants mecaniques sur le bord d acces, orientation vers l exterieur.',
  'Decouplage au plus pres des broches d alimentation du CI (<= 3 mm), entre alimentation et masse.',
  'Cristal/oscillateur au plus pres du MCU (<= 10 mm), pistes courtes, loin des signaux rapides.',
  'Regrouper par bloc fonctionnel : alimentation, MCU, interface, sortie.',
  'Aucun chevauchement de courtyards ; respecter les clearances du fabricant.',
  'Composants sensibles eloignes des sources de chaleur (regulateurs, etages de puissance).',
  'Minimiser la longueur totale des connexions (HPWL) et les croisements.',
  'Tous les composants dans Edge.Cuts avec marge >= 1 mm.',
  'Ne pas deplacer les connecteurs et composants verrouilles sauf contrainte mecanique.',
  'Paires differentielles symetriques et de longueur egale.',
];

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

export function buildMfgNetlistPrompt(
  cdcTechnique: string,
  allowedRefs?: string[],
  reference?: {
    components: MfgReferenceComponent[];
    placement?: MfgPlacementPoint[];
    ragHits?: MfgRagHit[];
    currentState?: MfgCurrentState;
    rules?: string[];
  },
): string {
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
    ...(reference && reference.components.length > 0
      ? [
          'FLUX DE REFERENCE VALIDE (a conserver STRICTEMENT) :',
          `Composants (${reference.components.length}) : ${reference.components.map((c) => `${c.ref}=${c.name}`).join(' | ')}`,
          ...(reference.placement && reference.placement.length > 0
            ? [
                `Emplacement deja propose : ${reference.placement.map((p) => `${p.ref}(${p.xMm},${p.yMm},${p.rotationDeg}deg)`).join(' ')}`,
              ]
            : []),
          'CONSIGNE : optimise UNIQUEMENT les emplacements (champ placement xMm/yMm/rotationDeg) sur ce plateau. Ne modifie ni la liste, ni le nombre, ni le nom, ni la nature des composants. Toute solution qui ne respecte pas exactement le flux de reference sera rejetee.',
        ]
      : []),
    ...(reference?.ragHits && reference.ragHits.length > 0
      ? [
          'RESSOURCES RAG :',
          ...reference.ragHits
            .slice(0, 6)
            .map(
              (h) =>
                `- [${h.collection}] ${h.title} (${h.section}): ${h.content.replace(/\s+/g, ' ').slice(0, 200)}`,
            ),
        ]
      : []),
    ...(reference?.currentState
      ? [
          'ETAT ACTUEL COMPLET DU PLATEAU (a optimiser, pas a reconstruire) :',
          ...(reference.currentState.board
            ? [
                `Plateau : ${reference.currentState.board.widthMm} x ${reference.currentState.board.heightMm} mm, origine (${reference.currentState.board.originX}, ${reference.currentState.board.originY}).`,
              ]
            : []),
          `Composants places (${reference.currentState.components.length}) : ${reference.currentState.components
            .map(
              (c) =>
                `${c.ref}(${c.name})@(${c.xMm ?? '?'},${c.yMm ?? '?'})${c.rotationDeg != null ? `r${c.rotationDeg}` : ''}${c.status ? `[${c.status}]` : ''}`,
            )
            .join(' | ')}`,
          ...(reference.currentState.nets && reference.currentState.nets.length > 0
            ? [
                `Nets (${reference.currentState.nets.length}) : ${reference.currentState.nets
                  .map((n) => `${n.name}[${n.pins.length}]`)
                  .join(', ')}`,
              ]
            : []),
        ]
      : []),
    ...(reference?.rules && reference.rules.length > 0
      ? [
          'REGLES D OPTIMISATION (les respecter sans tatonnement : proposer directement le meilleur placement) :',
          ...reference.rules.map((r, i) => `${i + 1}. ${r}`),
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

function normalizeComponentName(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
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

export interface MfgJudgePromptOptions {
  /** Regles d'art DESIGN1 (mini-axe 2) : le juge doit pouvoir les verifier. */
  rules?: string[];
  /** Placement initial valide : reference a ne pas degrader. */
  referencePlacement?: MfgPlacementPoint[];
  board?: MfgCurrentState['board'];
}

/** Juge de PLACEMENT (Axe 3) : compare les positions, pas les netlists. */
export function buildMfgJudgePrompt(
  cdcTechnique: string,
  candidates: MfgNetlistCandidate[],
  hits: MfgRagHit[],
  options: MfgJudgePromptOptions = {},
): string {
  return [
    'Tu es un juge de placement de PCB. Tu compares les PLACEMENTS candidats, pas les netlists.',
    `CDC technique:\n${cdcTechnique.slice(0, 2000)}`,
    '',
    '## PLACEMENTS CANDIDATS (criteres de jugement)',
    ...candidates.flatMap((c) => {
      const pts = c.proposedPlacement ?? [];
      return [
        `### ${c.id} (${c.provider})`,
        `Composants: ${c.netlist.components.map((x) => x.ref).join(', ')}`,
        ...(pts.length > 0
          ? [
              'Placement propose:',
              '| ref | xMm | yMm | rotationDeg |',
              '|-----|-----|-----|-------------|',
              ...pts.map((p) => `| ${p.ref} | ${p.xMm} | ${p.yMm} | ${p.rotationDeg} |`),
            ]
          : ['Placement propose: (aucun)']),
        '',
      ];
    }),
    '## PLACEMENT INITIAL DE REFERENCE (a ameliorer, pas a degrader)',
    ...(options.referencePlacement && options.referencePlacement.length > 0
      ? [
          '| ref | xMm | yMm | rotationDeg |',
          '|-----|-----|-----|-------------|',
          ...options.referencePlacement.map(
            (p) => `| ${p.ref} | ${p.xMm} | ${p.yMm} | ${p.rotationDeg} |`,
          ),
        ]
      : ['(aucun)']),
    '',
    ...(options.board
      ? [
          `Plateau reel: ${options.board.widthMm} x ${options.board.heightMm} mm, origine (${options.board.originX}, ${options.board.originY}).`,
        ]
      : []),
    "## REGLES D'ART / DESIGN1",
    ...(options.rules && options.rules.length > 0
      ? options.rules.map((r, i) => `${i + 1}. ${r}`)
      : ['(aucune)']),
    '',
    '## RESSOURCES RAG',
    ...(hits.length
      ? hits.map(
          (h) =>
            `- [${h.collection}] ${h.title} (${h.section}): ${h.content.replace(/\s+/g, ' ').slice(0, 300)}`,
        )
      : ['(aucun)']),
    '',
    'Reponds UNIQUEMENT en JSON: {"scores":[{"candidateId":"cand-1","score":0,"rationale":"..."}],"selectedId":"cand-1","justification":"..."}',
    '- Compare UNIQUEMENT les placements : chevauchements, regroupement fonctionnel, proximites (ex. C2 a <= 5 mm de U1.VCC), respect des regles, routabilite.',
    '- Les champs rationale et justification doivent etre rediges en francais et parler de placement (positions, proximites, chevauchements), jamais de netlist.',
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
  /** Flux de reference valide (composants + nature + placement deja propose). */
  referenceComponents?: MfgReferenceComponent[];
  referencePlacement?: MfgPlacementPoint[];
  /** Etat complet courant du plateau (composants places, nets, dimensions). */
  currentState?: MfgCurrentState;
  /** Regles d optimisation ; defaut MGF_PLACEMENT_RULES si currentState fourni. */
  placementRules?: string[];
  /** Regles DESIGN1 injectees dans le prompt du juge de placement (mini-axe 2). */
  judgeRules?: string[];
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

  // RAG collecte une seule fois : sert au prompt des candidats ET au juge.
  let ragHits: MfgRagHit[] = [];
  let ragError: string | undefined;
  if (input.deps?.searchRag) {
    try {
      const query = input.cdcTechnique.slice(0, 300);
      const [specHits, cdcHits] = await Promise.all([
        input.deps.searchRag('rag_spec', query, 5),
        input.deps.searchRag('rag_cdc', query, 3),
      ]);
      ragHits = [...specHits, ...cdcHits];
    } catch (e) {
      ragError = e instanceof Error ? e.message : 'RAG indisponible';
    }
  }

  const messages: GroqMessage[] = [
    {
      role: 'user',
      content: buildMfgNetlistPrompt(input.cdcTechnique, input.allowedRefs, {
        components: input.referenceComponents ?? [],
        placement: input.referencePlacement,
        ragHits,
        currentState: input.currentState,
        rules:
          input.placementRules ??
          (input.currentState ? MGF_PLACEMENT_RULES : undefined),
      }),
    },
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
    // Regle stricte : nature (nom) de chaque composant identique a la reference.
    const natureErrors: string[] = [];
    for (const rc of input.referenceComponents ?? []) {
      const got = netlist.components.find((c) => c.ref.toUpperCase() === rc.ref.toUpperCase());
      if (!got) continue; // deja couvert par missing
      const expected = normalizeComponentName(rc.name);
      const received = normalizeComponentName(got.name);
      if (expected && received && expected !== received) {
        natureErrors.push(`nature modifiee ${rc.ref}: attendu ${rc.name}, recu ${got.name}`);
      }
    }
    const allStrictErrors = [...strictErrors, ...natureErrors];
    return {
      id,
      provider,
      model: s.value.model,
      netlist,
      proposedPlacement: parseMfgProposedPlacement(s.value.content, allowed),
      valid: v.ok && allStrictErrors.length === 0,
      validationErrors: [...(v.ok ? [] : [v.reason ?? 'netlist invalide']), ...allStrictErrors],
    };
  });

  for (const c of candidates) c.score = scoreMfgCandidate(c);
  const failedProviders = candidates.filter((c) => !c.valid && c.error).map((c) => c.provider);
  if (failedProviders.length > 0) {
    degradedReasons.push(`fournisseurs en echec: ${failedProviders.join(',')}`);
  }

  // Tri stable : a score egal, l'ordre des fournisseurs departage.
  const deterministic = candidates
    .filter((c) => c.valid)
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))[0];
  let selected = deterministic;
  let justification = deterministic
    ? `Juge en échec — score géométrique seul (${deterministic.provider}, score ${deterministic.score}).`
    : 'Aucun candidat valide.';
  let judgeError: string | undefined;

  // Phase A2 - IA juge assistee du RAG (jamais bloquante).
  const validCandidates = candidates.filter((c) => c.valid);
  if (validCandidates.length > 0 && input.deps?.searchRag) {
    if (ragError) {
      judgeError = ragError;
    } else {
      try {
        const judgeProvider =
          input.deps?.judgeProvider ??
          process.env.PARTIVA_MGF_JUDGE_PROVIDER?.trim() ??
          available.find((p) => !providers.includes(p)) ??
          providers[0];
        if (!judgeProvider) throw new Error('aucun fournisseur pour le juge');
        const raw = await callLlm(judgeProvider, [
          {
            role: 'user',
            content: buildMfgJudgePrompt(input.cdcTechnique, validCandidates, ragHits, {
              rules: input.judgeRules ?? (input.currentState ? MGF_PLACEMENT_RULES : undefined),
              referencePlacement: input.referencePlacement,
              board: input.currentState?.board,
            }),
          },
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
    }
    if (judgeError) degradedReasons.push('juge RAG en echec');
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
