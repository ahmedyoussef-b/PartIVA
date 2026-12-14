// A.3 - Construction des prompts LLM de placement (deterministe, testable).
import type { AdoptedFlux } from './adopted-flux';

export interface PlacementRagHit {
  collection?: string;
  title: string;
  section: string;
  score: number;
  content?: string;
}

export interface PlacementPromptInput {
  adopted: AdoptedFlux;
  ragHits: PlacementRagHit[];
  rules: string[];
  feedback?: FeedbackExample[];
}

export interface FeedbackExample {
  rejectedComponents: Array<{ ref: string; xMm: number; yMm: number; rotationDeg: number }>;
  appliedComponents: Array<{ ref: string; xMm: number; yMm: number; rotationDeg: number }>;
  reason?: string;
}

/** Section « preferences utilisateur » : 3 paires max, 10 composants max par paire. */
function renderFeedbackSection(feedback?: FeedbackExample[]): string[] {
  if (!feedback || feedback.length === 0) return [];
  const lines = ['## EXEMPLES DE PRÉFÉRENCES UTILISATEUR (apprends de ces corrections)'];
  for (const f of feedback.slice(-3)) {
    lines.push("- L'utilisateur a rejeté cette proposition :");
    lines.push('  | ref | xMm | yMm | rotationDeg |');
    for (const c of f.rejectedComponents.slice(0, 10)) {
      lines.push(`  | ${c.ref} | ${c.xMm} | ${c.yMm} | ${c.rotationDeg} |`);
    }
    lines.push('- Au profit de celle-ci :');
    lines.push('  | ref | xMm | yMm | rotationDeg |');
    for (const c of f.appliedComponents.slice(0, 10)) {
      lines.push(`  | ${c.ref} | ${c.xMm} | ${c.yMm} | ${c.rotationDeg} |`);
    }
    if (f.reason) lines.push(`- Raison (si disponible) : "${f.reason}"`);
  }
  return lines;
}

export const MGF_PROMPT_MAX_COMPONENTS = 50;
export const MGF_PROMPT_MAX_RAG_CONTENT = 200;

export interface ComponentPlacementPromptInput {
  adopted: AdoptedFlux;
  targetComponent: { ref: string; name: string; footprint?: string; value?: string };
  placedSoFar: Array<{ ref: string; xMm: number; yMm: number; rotationDeg: number }>;
  ragHits: PlacementRagHit[];
  rules: string[];
  previousError?: string;
  feedback?: FeedbackExample[];
}

/** Prompt pour placer UN SEUL composant, les autres etant figes. */
export function buildComponentPlacementPrompt(input: ComponentPlacementPromptInput): string {
  const { adopted, targetComponent, placedSoFar, ragHits, rules, previousError } = input;
  const components = adopted.components.slice(0, MGF_PROMPT_MAX_COMPONENTS);
  const isAnchor = adopted.anchors.some(
    (a) => a.toUpperCase() === targetComponent.ref.toUpperCase(),
  );
  return [
    'Tu es un expert en placement de PCB. Tu dois placer UN SEUL composant.',
    '',
    '## COMPOSANTS (référence absolue : NE PAS MODIFIER)',
    '| ref | name | footprint | value |',
    '|-----|------|-----------|-------|',
    ...components.map(
      (c) => `| ${c.ref} | ${c.name} | ${c.footprint ?? '-'} | ${c.value ?? '-'} |`,
    ),
    '',
    '## ÉTAT ACTUEL (composants déjà placés : NE PAS DÉPLACER)',
    ...(placedSoFar.length > 0
      ? [
          '| ref | xMm | yMm | rotationDeg |',
          '|-----|-----|-----|-------------|',
          ...placedSoFar.map((p) => `| ${p.ref} | ${p.xMm} | ${p.yMm} | ${p.rotationDeg} |`),
        ]
      : ["(aucun composant placé pour l'instant)"]),
    '',
    '## ANCHORS (FIGÉS : NE JAMAIS DÉPLACER)',
    ...(adopted.anchors.length > 0
      ? adopted.anchors.map((a) => `- ${a}`)
      : ['(aucun anchor pour ce projet)']),
    '',
    '## COMPOSANT À PLACER',
    `ref: ${targetComponent.ref}`,
    `name: ${targetComponent.name}`,
    `footprint: ${targetComponent.footprint ?? '-'}`,
    `value: ${targetComponent.value ?? '-'}`,
    ...(isAnchor ? [`(attention : ${targetComponent.ref} est un anchor figé)`] : []),
    '',
    "## RÈGLES D'ART",
    ...rules.map((r, i) => `${i + 1}. ${r}`),
    '',
    '## RESSOURCES RAG',
    ...(ragHits.length > 0
      ? ragHits.map(
          (h) =>
            `- [${h.collection ?? 'rag'}] ${h.title} (${h.section}) — score: ${h.score}${h.content ? ` : ${h.content.slice(0, MGF_PROMPT_MAX_RAG_CONTENT)}` : ''}`,
        )
      : ['- (aucune)']),
    '',
    ...renderFeedbackSection(input.feedback),
    ...(input.feedback && input.feedback.length > 0 ? [''] : []),
    ...(previousError
      ? ['## ERREUR PRÉCÉDENTE', `Le dernier essai a échoué : ${previousError}`, 'Corrige cette erreur dans ta nouvelle proposition.', '']
      : []),
    '## CONSIGNE',
    `- Place le composant ${targetComponent.ref} à une position optimale.`,
    '- Ne déplace PAS les composants déjà placés.',
    '- Ne déplace PAS les anchors.',
    '- Ne modifie PAS la liste des composants.',
    '- Si une position est invalide (chevauchement, hors-cadre), propose une autre.',
    '- Réponds en français pour tous les champs textuels (rationale, descriptions).',
    '',
    '## FORMAT DE RÉPONSE (JSON strict)',
    '{',
    `  "ref": "${targetComponent.ref}",`,
    '  "xMm": 0,',
    '  "yMm": 0,',
    '  "rotationDeg": 0,',
    '  "rationale": "<explication concise>"',
    '}',
  ].join('\n');
}

/**
 * Prompt d'optimisation globale du placement.
 * Deterministe (aucune date, aucun alea) ; part du placement initial du flux adopte.
 * Throw si le flux adopte ne contient aucun composant.
 */
export function buildPlacementPrompt(input: PlacementPromptInput): string {
  const { adopted, ragHits, rules } = input;
  if (!adopted.components || adopted.components.length === 0) {
    throw new Error('Flux adopté vide : aucun composant à placer');
  }
  const components = adopted.components.slice(0, MGF_PROMPT_MAX_COMPONENTS);
  const truncated = adopted.components.length > MGF_PROMPT_MAX_COMPONENTS;

  const lines: string[] = [
    'Tu es un expert en placement de PCB. Tu dois optimiser le placement des composants.',
    '',
    '## COMPOSANTS (référence absolue : NE PAS MODIFIER CETTE LISTE)',
    '| ref | name | footprint | value |',
    '|-----|------|-----------|-------|',
    ...components.map((c) => `| ${c.ref} | ${c.name} | ${c.footprint ?? '-'} | ${c.value ?? '-'} |`),
    ...(truncated
      ? [`(liste tronquée à ${MGF_PROMPT_MAX_COMPONENTS} composants sur ${adopted.components.length})`]
      : []),
    '',
    '## PLACEMENT INITIAL (référence : améliore ces positions, ne repars pas de zéro)',
    '| ref | xMm | yMm | rotationDeg |',
    '|-----|-----|-----|-------------|',
    ...components.map((c) => `| ${c.ref} | ${c.xMm} | ${c.yMm} | ${c.rotationDeg} |`),
    `Plateau : ${adopted.board.widthMm} x ${adopted.board.heightMm} mm, origine (${adopted.board.originX}, ${adopted.board.originY}).`,
    '',
    '## ANCHORS (composants FIGÉS : NE JAMAIS DÉPLACER)',
    'Les composants suivants ont des contraintes mécaniques ou thermiques.',
    'Ils doivent rester EXACTEMENT à leur position initiale :',
    '',
    ...(adopted.anchors.length > 0
      ? [
          '| ref | xMm | yMm | rotationDeg | raison |',
          '|-----|-----|-----|-------------|--------|',
          ...adopted.anchors.map((ref) => {
            const c = components.find((x) => x.ref.toUpperCase() === ref.toUpperCase());
            const fp = (c?.footprint ?? '').toLowerCase();
            const reason = ref.toUpperCase().startsWith('J')
              ? 'Connecteur'
              : ref.toUpperCase().startsWith('U')
                ? 'IC'
                : fp.startsWith('connector')
                  ? 'Connecteur'
                  : fp.includes('package_')
                    ? 'IC (footprint Package_*)'
                    : 'Composant figé';
            return `| ${ref} | ${c?.xMm ?? '-'} | ${c?.yMm ?? '-'} | ${c?.rotationDeg ?? '-'} | ${reason} |`;
          }),
        ]
      : ['(aucun anchor pour ce projet)']),
    '',
    "## RÈGLES D'ART (à respecter impérativement)",
    ...rules.map((r, i) => `${i + 1}. ${r}`),
    '',
    '## RESSOURCES RAG (contexte documentaire)',
    ...(ragHits.length > 0
      ? ragHits.map(
          (h) =>
            `- [${h.collection ?? 'rag'}] ${h.title} (${h.section}) — score: ${h.score}${h.content ? ` : ${h.content.slice(0, MGF_PROMPT_MAX_RAG_CONTENT)}` : ''}`,
        )
      : ['- (aucune)']),
    '',
    ...renderFeedbackSection(input.feedback),
    ...(input.feedback && input.feedback.length > 0 ? [''] : []),
    '## CONSIGNE',
    '- Garde EXACTEMENT les mêmes composants (mêmes refs, mêmes noms, même nombre).',
    '- Améliore uniquement les positions (xMm, yMm, rotationDeg).',
    '- Base-toi sur le placement initial fourni.',
    "- Respecte les règles d'art et les ressources RAG.",
    '- Réponds en français pour tous les champs textuels (rationale, descriptions).',
    '- Tu ne dois PAS modifier les positions des anchors listés ci-dessus.',
    '- Le champ rationale doit mentionner la conservation des anchors.',
    '',
    '## FORMAT DE RÉPONSE (JSON strict, aucun texte avant/après)',
    '{',
    '  "placement": [',
    '    { "ref": "U1", "xMm": 30, "yMm": 40, "rotationDeg": 0 }',
    '  ],',
    '  "rationale": "Explication concise des choix de placement."',
    '}',
  ];
  return lines.join('\n');
}

export interface GlobalRefinementInput {
  assembledPlacement: Array<{ ref: string; xMm: number; yMm: number; rotationDeg: number }>;
  adopted: AdoptedFlux;
  rules: string[];
  ragHits: PlacementRagHit[];
  feedbacks?: FeedbackExample[];
}

/**
 * Prompt de raffinement global : l'IA propose une version ALTERNATIVE du
 * placement assemble (jamais from scratch), sans modifier la liste.
 */
export function buildGlobalRefinementPrompt(input: GlobalRefinementInput): string {
  const { assembledPlacement, adopted, rules, ragHits, feedbacks } = input;
  return [
    'Tu es un expert en placement de PCB. Le placement suivant a été assemblé composant par composant.',
    'Tu dois proposer une version ALTERNATIVE qui améliore ce placement.',
    '',
    '## PLACEMENT ASSEMBLÉ (référence : améliore, ne repars pas de zéro)',
    '| ref | xMm | yMm | rotationDeg |',
    '|-----|-----|-----|-------------|',
    ...assembledPlacement.map((p) => `| ${p.ref} | ${p.xMm} | ${p.yMm} | ${p.rotationDeg} |`),
    '',
    '## COMPOSANTS (référence absolue : ne pas modifier)',
    '| ref | name | footprint | value |',
    '|-----|------|-----------|-------|',
    ...adopted.components.map(
      (c) => `| ${c.ref} | ${c.name} | ${c.footprint ?? '-'} | ${c.value ?? '-'} |`,
    ),
    '',
    '## ANCHORS (ne pas déplacer)',
    ...(adopted.anchors.length > 0 ? adopted.anchors.map((a) => `- ${a}`) : ['(aucun)']),
    '',
    "## RÈGLES D'ART",
    ...rules.map((r, i) => `${i + 1}. ${r}`),
    '',
    '## RESSOURCES RAG',
    ...(ragHits.length > 0
      ? ragHits.map(
          (h) =>
            `- [${h.collection ?? 'rag'}] ${h.title} (${h.section}) — score: ${h.score}${h.content ? ` : ${h.content.slice(0, MGF_PROMPT_MAX_RAG_CONTENT)}` : ''}`,
        )
      : ['- (aucune)']),
    ...renderFeedbackSection(feedbacks),
    '',
    '## CONSIGNE',
    '- Propose une version alternative du placement.',
    '- Ne modifie PAS la liste des composants.',
    '- Ne déplace PAS les anchors.',
    '- Améliore le placement existant (HPWL, regroupement, respect des règles).',
    '',
    '## FORMAT DE RÉPONSE (JSON strict)',
    '{',
    '  "placement": [ { "ref": "U1", "xMm": 0, "yMm": 0, "rotationDeg": 0 } ],',
    '  "rationale": "..."',
    '}',
  ].join('\n');
}

export interface CrossReviewInput {
  proposals: Array<{
    source: string;
    components: Array<{ ref: string; xMm: number; yMm: number; rotationDeg: number }>;
    rationale: string;
  }>;
  adopted: AdoptedFlux;
  rules: string[];
}

/** Prompt de cross-review : note les propositions et en designe une. */
export function buildCrossReviewPrompt(input: CrossReviewInput): string {
  const letters = 'ABCDEFGHIJ';
  return [
    'Tu es un expert en placement de PCB. Évalue les propositions suivantes.',
    ...input.proposals.flatMap((p, i) => [
      '',
      `## PROPOSITION ${letters[i] ?? String(i + 1)} (${p.source})`,
      '| ref | xMm | yMm | rotationDeg |',
      '|-----|-----|-----|-------------|',
      ...p.components
        .slice(0, 20)
        .map((c) => `| ${c.ref} | ${c.xMm} | ${c.yMm} | ${c.rotationDeg} |`),
      `Rationale : ${p.rationale.slice(0, 300)}`,
    ]),
    '',
    '## CRITÈRES',
    "- Respect des règles d'art.",
    '- Absence de chevauchement.',
    '- Minimisation du HPWL.',
    '- Préservation du placement initial.',
    '',
    '## CONSIGNE',
    'Note chaque proposition de 1 à 10. Réponds en JSON strict :',
    '{ "scores": [ { "source": "assembled", "score": 8, "rationale": "..." } ], "selectedSource": "assembled", "overallRationale": "..." }',
  ].join('\n');
}

export interface TargetedCorrectionInput {
  adopted: AdoptedFlux;
  faultyComponents: Array<{
    ref: string;
    name: string;
    footprint?: string;
    value?: string;
    localScore: number;
    reasons: string[];
  }>;
  placedSoFar: Array<{ ref: string; xMm: number; yMm: number; rotationDeg: number }>;
  ragHits: PlacementRagHit[];
  rules: string[];
}

/** Prompt de correction ciblee : seuls les composants fautifs peuvent bouger. */
export function buildTargetedCorrectionPrompt(input: TargetedCorrectionInput): string {
  const { adopted, faultyComponents, placedSoFar, ragHits, rules } = input;
  if (faultyComponents.length === 0) {
    throw new Error('Aucun composant fautif : pas de correction à faire');
  }
  return [
    'Tu es un expert en placement de PCB. Tu dois corriger UNIQUEMENT les composants suivants.',
    '',
    '## COMPOSANTS FAUTIFS (à replacer)',
    '| ref | name | localScore | raison |',
    '|-----|------|------------|--------|',
    ...faultyComponents.map(
      (c) => `| ${c.ref} | ${c.name} | ${c.localScore} | ${c.reasons.join(' · ')} |`,
    ),
    '',
    '## COMPOSANTS FIGÉS (NE PAS DÉPLACER)',
    ...(placedSoFar.length > 0
      ? [
          '| ref | xMm | yMm | rotationDeg |',
          '|-----|-----|-----|-------------|',
          ...placedSoFar.map((p) => `| ${p.ref} | ${p.xMm} | ${p.yMm} | ${p.rotationDeg} |`),
        ]
      : ['(aucun)']),
    '',
    '## ANCHORS (NE PAS DÉPLACER)',
    ...(adopted.anchors.length > 0 ? adopted.anchors.map((a) => `- ${a}`) : ['(aucun)']),
    '',
    "## RÈGLES D'ART",
    ...rules.map((r, i) => `${i + 1}. ${r}`),
    '',
    '## RESSOURCES RAG',
    ...(ragHits.length > 0
      ? ragHits.map(
          (h) =>
            `- [${h.collection ?? 'rag'}] ${h.title} (${h.section}) — score: ${h.score}${h.content ? ` : ${h.content.slice(0, MGF_PROMPT_MAX_RAG_CONTENT)}` : ''}`,
        )
      : ['- (aucune)']),
    '',
    '## CONSIGNE',
    '- Place UNIQUEMENT les composants listés dans « COMPOSANTS FAUTIFS ».',
    '- Ne déplace PAS les composants figés.',
    '- Ne déplace PAS les anchors.',
    '- Pour chaque composant fautif, propose une nouvelle position qui améliore son score.',
    '',
    '## FORMAT DE RÉPONSE (JSON strict)',
    '{',
    '  "placement": [ { "ref": "R1", "xMm": 12, "yMm": 8, "rotationDeg": 0 } ],',
    '  "rationale": "..."',
    '}',
  ].join('\n');
}

export interface ConstrainedPlacementInput {
  adopted: AdoptedFlux;
  targetComponent: { ref: string; name: string; footprint?: string; value?: string };
  placedSoFar: Array<{ ref: string; xMm: number; yMm: number; rotationDeg: number }>;
  ragHits: PlacementRagHit[];
  rules: string[];
  constraints?: { minX?: number; maxX?: number; minY?: number; maxY?: number };
}

/** Prompt contraint (quadrant) pour forcer la convergence quand les IA divergent. */
export function buildConstrainedPlacementPrompt(input: ConstrainedPlacementInput): string {
  const { adopted, targetComponent, placedSoFar, ragHits, rules, constraints } = input;
  const hasConstraints =
    !!constraints &&
    [constraints.minX, constraints.maxX, constraints.minY, constraints.maxY].every(
      (v) => typeof v === 'number',
    );
  const isAnchor = adopted.anchors.some(
    (a) => a.toUpperCase() === targetComponent.ref.toUpperCase(),
  );
  return [
    'Tu es un expert en placement de PCB. Place UN SEUL composant.',
    '',
    '## COMPOSANT À PLACER',
    `ref: ${targetComponent.ref}`,
    `name: ${targetComponent.name}`,
    `footprint: ${targetComponent.footprint ?? '-'}`,
    `value: ${targetComponent.value ?? '-'}`,
    ...(isAnchor ? [`(attention : ${targetComponent.ref} est un anchor figé)`] : []),
    '',
    '## CONTRAINTE DE POSITION (impérative)',
    ...(hasConstraints
      ? [
          `La position doit être dans le quadrant : x ∈ [${constraints?.minX}, ${constraints?.maxX}], y ∈ [${constraints?.minY}, ${constraints?.maxY}] (respecter strictement ces bornes)`,
        ]
      : ['quadrant : board entier (aucune contrainte specifique)']),
    '',
    '## COMPOSANTS FIGÉS',
    ...(placedSoFar.length > 0
      ? [
          '| ref | xMm | yMm | rotationDeg |',
          '|-----|-----|-----|-------------|',
          ...placedSoFar.map((p) => `| ${p.ref} | ${p.xMm} | ${p.yMm} | ${p.rotationDeg} |`),
        ]
      : ['(aucun)']),
    '',
    '## ANCHORS',
    ...(adopted.anchors.length > 0 ? adopted.anchors.map((a) => `- ${a}`) : ['(aucun)']),
    '',
    "## RÈGLES D'ART",
    ...rules.map((r, i) => `${i + 1}. ${r}`),
    '',
    '## RESSOURCES RAG',
    ...(ragHits.length > 0
      ? ragHits.map(
          (h) =>
            `- [${h.collection ?? 'rag'}] ${h.title} (${h.section}) — score: ${h.score}${h.content ? ` : ${h.content.slice(0, MGF_PROMPT_MAX_RAG_CONTENT)}` : ''}`,
        )
      : ['- (aucune)']),
    '',
    '## CONSIGNE',
    '- Place le composant dans le quadrant indiqué.',
    '- Ne déplace pas les autres composants.',
    '- Ne déplace pas les anchors.',
    '',
    '## FORMAT DE RÉPONSE (JSON strict)',
    '{',
    `  "ref": "${targetComponent.ref}",`,
    '  "xMm": 0,',
    '  "yMm": 0,',
    '  "rotationDeg": 0,',
    '  "rationale": "..."',
    '}',
  ].join('\n');
}

export interface MoveEvaluationPromptInput {
  adopted: AdoptedFlux;
  componentRef: string;
  from: { x: number; y: number };
  to: { x: number; y: number };
  geometric: {
    score: number;
    criteria: Array<{ label: string; score: number; explanation: string }>;
  };
  ragHits: PlacementRagHit[];
  rules: string[];
}

/** Prompt de jugement MGF d'un deplacement manuel (IA + RAG + etat initial du flux). */
export function buildMoveEvaluationPrompt(input: MoveEvaluationPromptInput): string {
  const { adopted, componentRef, from, to, geometric, ragHits, rules } = input;
  const base = adopted.components.find((c) => c.ref.toUpperCase() === componentRef.toUpperCase());
  return [
    'Tu es un expert en placement de PCB. Tu dois juger un DEPLACEMENT MANUEL de composant.',
    '',
    '## COMPOSANT DEPLACE',
    `${componentRef} (${base?.name ?? '-'}, ${base?.footprint ?? '-'})`,
    `position initiale : (${from.x}, ${from.y}) mm -> nouvelle position : (${to.x}, ${to.y}) mm`,
    '',
    '## ETAT INITIAL DU FLUX ADOPTE (placement de reference)',
    '| ref | xMm | yMm | rotationDeg |',
    '|-----|-----|-----|-------------|',
    ...adopted.components.map((c) => `| ${c.ref} | ${c.xMm} | ${c.yMm} | ${c.rotationDeg} |`),
    `Plateau : ${adopted.board.widthMm} x ${adopted.board.heightMm} mm, origine (${adopted.board.originX}, ${adopted.board.originY}).`,
    '',
    `## SCORE GEOMETRIQUE (algorithme) : ${geometric.score}/100`,
    ...geometric.criteria.map((c) => `- ${c.label} : ${c.score}/100 - ${c.explanation}`),
    '',
    "## REGLES D'ART",
    ...rules.map((r, i) => `${i + 1}. ${r}`),
    '',
    '## RESSOURCES RAG',
    ...(ragHits.length > 0
      ? ragHits.map(
          (h) =>
            `- [${h.collection ?? 'rag'}] ${h.title} (${h.section}) : ${(h.content ?? '').slice(0, MGF_PROMPT_MAX_RAG_CONTENT)}`,
        )
      : ['- (aucune)']),
    '',
    '## CONSIGNE',
    '- Juge si la nouvelle position est acceptable (electricite, mecanique, routabilite, regles d art, RAG).',
    '- Tu peux confirmer ou rejeter le score geometrique, avec justification.',
    '- Réponds en français.',
    '',
    '## FORMAT DE REPONSE (JSON strict)',
    '{ "decision": "validated" | "rejected", "score": 0, "rationale": "..." }',
  ].join('\n');
}

export interface SingleNetCorrectionPromptInput {
  net: { name: string; pins: string[] };
  components: Array<{ reference: string; name?: string | null; footprint?: string | null }>;
  ragHits: PlacementRagHit[];
  validationError?: string;
}

/** Prompt de correction d'UN SEUL net : isolation stricte (aucun autre net fourni). */
export function buildSingleNetCorrectionPrompt(input: SingleNetCorrectionPromptInput): string {
  const { net, components, ragHits, validationError } = input;
  const involved = new Set(net.pins.map((p) => p.split('.')[0]?.toUpperCase() ?? ''));
  return [
    'Tu es un ingénieur en électronique. Tu dois corriger UN SEUL net.',
    '',
    '## NET À CORRIGER',
    `name: ${net.name}`,
    `pins: ${net.pins.join(', ')}`,
    '',
    '## COMPOSANTS CONCERNÉS',
    '| ref | name | footprint |',
    '|-----|------|-----------|',
    ...components
      .filter((c) => involved.has(c.reference.toUpperCase()))
      .map((c) => `| ${c.reference} | ${c.name ?? '-'} | ${c.footprint ?? '-'} |`),
    '',
    "## RÈGLES D'ART / RAG",
    ...(ragHits.length > 0
      ? ragHits
          .slice(0, 5)
          .map(
            (h) =>
              `- [${h.collection ?? 'rag'}] ${h.title} (${h.section}) : ${(h.content ?? '').slice(0, MGF_PROMPT_MAX_RAG_CONTENT)}`,
          )
      : ['- (aucune)']),
    ...(validationError ? ['', '## ERREUR DE VALIDATION À CORRIGER', validationError] : []),
    '',
    '## CONSIGNE',
    '- Corrige UNIQUEMENT ce net (mêmes composants concernés, pins cohérentes avec les empreintes).',
    '- Ne modifie pas les autres nets (ils ne te sont volontairement pas fournis).',
    '- Réponds avec un seul net au format { "net": { "name", "pins" }, "rationale" }.',
    '- Le rationale doit être rédigé en français.',
    '',
    '## FORMAT DE RÉPONSE (JSON strict)',
    '{',
    '  "net": { "name": "RESET", "pins": ["U1.4", "R1.2"] },',
    '  "rationale": "..."',
    '}',
  ].join('\n');
}
