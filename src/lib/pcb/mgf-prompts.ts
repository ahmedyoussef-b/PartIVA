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
}

export const MGF_PROMPT_MAX_COMPONENTS = 50;
export const MGF_PROMPT_MAX_RAG_CONTENT = 200;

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
    '## CONSIGNE',
    '- Garde EXACTEMENT les mêmes composants (mêmes refs, mêmes noms, même nombre).',
    '- Améliore uniquement les positions (xMm, yMm, rotationDeg).',
    '- Base-toi sur le placement initial fourni.',
    "- Respecte les règles d'art et les ressources RAG.",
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
