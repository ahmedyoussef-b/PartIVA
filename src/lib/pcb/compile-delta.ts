import { hashKey } from '@/lib/utils/llm-guard';
import type { CompileConflict, RequirementAnswer } from './types';
import { COMPILED_BLOC_CATEGORY } from './markdown';
import { ANSWER_BLOCK_IMPACT } from './answer-block-impact';

export const COMPILED_BLOCK_TITLES: Record<number, string> = {
  1: "Contexte d'usage",
  2: 'Fonctionnel',
  3: 'Électronique',
  4: 'Mécanique',
  5: 'Fabrication',
  6: 'Qualité',
  7: 'Coût',
};

export interface BlockCompileResult {
  block: string;
  answers: RequirementAnswer[];
  conflicts: CompileConflict[];
}

function questionIdsForBlock(blockNumber: number): string[] {
  const out: string[] = [];
  for (const [qid, blocks] of Object.entries(ANSWER_BLOCK_IMPACT)) {
    if (blocks.includes(blockNumber)) out.push(qid);
  }
  return out;
}

function answersForBlock(blockNumber: number, userAnswers: RequirementAnswer[]): RequirementAnswer[] {
  const category = COMPILED_BLOC_CATEGORY[blockNumber];
  const qids = new Set(questionIdsForBlock(blockNumber));
  return userAnswers.filter((a) => qids.has(a.questionId) || (category && a.blockId === category));
}

export function buildBlockPrompt(
  blockNumber: number,
  projectName: string,
  description: string,
  questionList: string,
  constraints: string[],
  userAnswers: RequirementAnswer[],
): string {
  const title = COMPILED_BLOCK_TITLES[blockNumber] ?? `Bloc ${blockNumber}`;
  const blockAnswers = answersForBlock(blockNumber, userAnswers);
  const constraintBlock = constraints.length
    ? `INTERDICTIONS ABSOLUES (extraites mot pour mot du texte du client) :\n${constraints.map((c) => `- ${c}`).join('\n')}\nCes éléments sont formellement exclus. Ne les réintroduis sous aucune forme, même pour satisfaire un autre besoin. Reproduis-les telles quelles dans "Extrait client" si pertinent, mais n'écris jamais le terme interdit dans une affirmation positive. Si un besoin entre en conflit avec une interdiction, n'enfreins pas l'interdiction : ajoute le conflit dans "conflicts" (questionId, forbidden, need, explanation) et laisse le champ concerné non rempli.\n`
    : "Aucune interdiction explicite n'a été relevée dans le texte du client.";
  const userAnswersBlock = blockAnswers.length
    ? `VALEURS MODIFIÉES/CONFIRMÉES PAR L'UTILISATEUR (prioritaires sur propositions LLM) :\n${blockAnswers.map((a) => `- [${a.blockId}/${a.questionId}] ${a.answer} (${a.status})`).join('\n')}\nCes valeurs utilisateur priment sur toute proposition automatique. Ne les écrase pas ; conserve-les dans "answers" avec leur valeur exacte.`
    : "VALEURS MODIFIÉES/CONFIRMÉES PAR L'UTILISATEUR (prioritaires sur propositions LLM) :\n- (aucune)";

  return `Tu es un ingénieur électronique expert. Tu reçois un cahier des charges (CDC1) rédigé par un client.

NOM DU PROJET :
${projectName || '(non renseigné)'}

DESCRIPTION LIBRE DU CLIENT (source de vérité) :
${description}

CHAMPS DU FORMULAIRE (blockId / questionId : libellé) :
${questionList}

${constraintBlock}

${userAnswersBlock}

OBJECTIF : produire UNIQUEMENT le Bloc ${blockNumber} (${title}) du CDC2, en séparant STRICTEMENT ce que le client a dit de ce que tu proposes.

FORMAT "block" (markdown, un seul bloc) :
### Bloc ${blockNumber} - ${title}
**Extrait client :**
- ... (uniquement ce que le client a écrit ; si rien : "Non renseigné par le client")
**Propositions ingénieur (à valider) :**
- ... (proposition/valeur typique/calcul possible) - marquer chaque item "proposition" ou "à valider"

RÈGLES STRICTES (F1 + hybride) :
- "Extrait client" = fidèle au texte client, aucune invention, aucune valeur déduite.
- "Propositions ingénieur (à valider)" = valeurs calculées/typiques/alternatives possibles. Chaque proposition doit être étiquetée "proposition" ou "à valider".
- Ne JAMAIS présenter une proposition comme un fait client.
- Pour les valeurs calculées (R, C, fréquence, courant, puissance...), donner la formule/justification courte.
- Si une information manque côté client, ne pas l'inventer dans "Extrait client" ; la mettre en proposition ou "à préciser".
- Ne transforme pas une interdiction en spécification positive.
- Exprime TOUS les prix, budgets et coûts en dinars tunisiens (DT / TND). N'utilise JAMAIS d'euros (€) ni de dollars ($).
- Si info ambiguë/contradictoire : la signaler dans "Extrait client" et ne pas trancher.

Réponds UNIQUEMENT en JSON valide, sans markdown autour du JSON :
{
  "block": "### Bloc ${blockNumber} - ${title}\\n...",
  "answers": [
    { "blockId": "...", "questionId": "...", "answer": "valeur", "status": "proposed" }
  ],
  "conflicts": [
    { "questionId": "...", "forbidden": "...", "need": "...", "explanation": "..." }
  ]
}`;
}

export function extractBlocks(globalCompiled: string): Map<number, string> {
  const map = new Map<number, string>();
  if (!globalCompiled) return map;
  const text = globalCompiled.replace(/\r\n/g, '\n');
  const re = /^###\s+Bloc\s+(\d+)\b.*$/gim;
  const matches: Array<{ n: number; start: number; headerEnd: number }> = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    matches.push({ n: Number(m[1] || 0), start: m.index, headerEnd: m.index + m[0].length });
  }
  for (let i = 0; i < matches.length; i++) {
    const cur = matches[i]!;
    const next = matches[i + 1];
    const end = next ? next.start : text.length;
    map.set(cur.n, text.slice(cur.start, end).trimEnd());
  }
  return map;
}

export function spliceBlock(globalCompiled: string, blockNumber: number, newBlockRaw: string): string {
  const raw = (newBlockRaw || '').trim();
  const blockRe = new RegExp(`^###\\s+Bloc\\s+${blockNumber}\\b`, 'im');
  if (!blockRe.test(raw)) return globalCompiled; // malformed => safe fallback
  const text = (globalCompiled || '').replace(/\r\n/g, '\n');
  const blocks = extractBlocks(text);
  if (!blocks.has(blockNumber)) {
    const sep = text.trim() ? '\n\n' : '';
    return `${text.trimEnd()}${sep}${raw}`;
  }
  // replace block N range
  const re = /^###\s+Bloc\s+(\d+)\b.*$/gim;
  const matches: Array<{ n: number; start: number; end: number }> = [];
  let m: RegExpExecArray | null;
  const all: Array<{ n: number; start: number }> = [];
  while ((m = re.exec(text)) !== null) all.push({ n: Number(m[1] || 0), start: m.index });
  for (let i = 0; i < all.length; i++) {
    const cur = all[i]!;
    const next = all[i + 1];
    matches.push({ n: cur.n, start: cur.start, end: next ? next.start : text.length });
  }
  const target = matches.find((x) => x.n === blockNumber);
  if (!target) return globalCompiled;
  return `${text.slice(0, target.start)}${raw}\n\n${text.slice(target.end).trimStart()}`.trimEnd();
}

export function blockCacheKey(
  projectName: string,
  description: string,
  blockNumber: number,
  blockAnswers: RequirementAnswer[],
): string {
  const answersHash = hashKey(JSON.stringify(blockAnswers));
  return `pcb:compile:v8:block:${blockNumber}:${hashKey(`${projectName}|${description}|${answersHash}`)}`;
}

export function globalDeltaKey(projectName: string, description: string): string {
  return `pcb:compile:v8:global:${hashKey(`${projectName}|${description}`)}`;
}

export function initDeltaKey(projectName: string, description: string): string {
  return `pcb:compile:v8:init:${hashKey(`${projectName}|${description}`)}`;
}
