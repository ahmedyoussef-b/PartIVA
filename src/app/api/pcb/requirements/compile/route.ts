import { NextResponse } from 'next/server';
import { callGroq, hasLlmProvider } from '@/lib/ai/groq-client';
import { requireAdmin } from '@/lib/auth-admin';
import { requirementBlocks } from '@/lib/pcb/requirement-blocks';
import {
  checkConstraintViolations,
  extractNegativeConstraints,
  neutralizeForbiddenTerms,
  reconcileConflicts,
} from '@/lib/pcb/negative-constraints';
import type { CompileConflict, CompileViolation, RequirementAnswer } from '@/lib/pcb/types';
import { COMPILED_BLOC_CATEGORY } from '@/lib/pcb/markdown';
import { detectSuspectLinks, type SuspectLink } from '@/lib/pcb/suspect-links';
import { detectCrossBlockContradictions, type CrossBlockContradiction } from '@/lib/pcb/cross-block-contradictions';
import { impactedBlocksForChangedAnswers } from '@/lib/pcb/answer-block-impact';
import { buildBlockPrompt, blockCacheKey, extractBlocks, globalDeltaKey, initDeltaKey, spliceBlock } from '@/lib/pcb/compile-delta';
import { acquireLlmGuard, hashKey } from '@/lib/utils/llm-guard';
import { getLlmCacheAsync, setLlmCacheAsync } from '@/lib/utils/llm-cache';
import { searchRag } from '@/lib/rag/store';

export const runtime = 'nodejs';
export const maxDuration = 60;

interface CompileResult {
  compiled: string;
  answers: RequirementAnswer[];
  constraints: string[];
  conflicts: CompileConflict[];
  violations: CompileViolation[];
  contradictions: CrossBlockContradiction[];
  needsReview: boolean;
  count: number;
  answersSnapshot?: RequirementAnswer[];
  deltaFallback?: boolean;
}

type CompileResultWithSuspects = CompileResult & { suspectLinks: SuspectLink[] };

interface DeltaState {
  answersSnapshot: RequirementAnswer[];
  compiled: string;
  answers?: RequirementAnswer[];
}

function mapBlockIdToCategory(blockId: string): string | null {
  if (/^\d+$/.test(blockId)) {
    return COMPILED_BLOC_CATEGORY[Number(blockId)] ?? null;
  }
  const categories = new Set(Object.values(COMPILED_BLOC_CATEGORY));
  return categories.has(blockId) ? blockId : null;
}

function applySuspectLinks(
  answers: RequirementAnswer[],
  suspectLinks: SuspectLink[],
): RequirementAnswer[] {
  if (suspectLinks.length === 0) return answers;
  const impacted = new Set(suspectLinks.map((s) => s.blockCategory));
  return answers.map((a) => {
    if (a.status === 'confirmed') return a; // C6: never downgrade confirmed
    const cat = mapBlockIdToCategory(a.blockId);
    if (cat && impacted.has(cat)) {
      return { ...a, status: 'to_verify' as const };
    }
    return a;
  });
}

function buildQuestionList(): string {
  const lines: string[] = [];
  for (const block of requirementBlocks) {
    if (block.id === 'summary') continue;
    for (const q of block.questions) {
      const opts = q.options ? ` (options: ${q.options.join(', ')})` : '';
      const req = q.required ? ' [obligatoire]' : '';
      lines.push(`- blockId="${block.id}", questionId="${q.id}" : ${q.label}${opts}${req}`);
    }
  }
  return lines.join('\n');
}

function canonicalizeAnswers(answers: RequirementAnswer[]): RequirementAnswer[] {
  return (Array.isArray(answers) ? answers : [])
    .filter((a) => a && typeof a.questionId === 'string' && typeof a.answer === 'string')
    .filter((a) => a.answer.trim() !== '' && a.status !== 'missing')
    .map((a) => ({
      blockId: typeof a.blockId === 'string' ? a.blockId : '',
      questionId: a.questionId,
      answer: a.answer.trim().slice(0, 500),
      status: a.status,
    }))
    .sort((a, b) => {
      const k = `${a.blockId}|${a.questionId}`;
      const kb = `${b.blockId}|${b.questionId}`;
      return k.localeCompare(kb);
    })
    .slice(0, 200);
}

function buildPrompt(
  projectName: string,
  description: string,
  questionList: string,
  constraints: string[],
  userAnswers: RequirementAnswer[],
  ragContext = '',
): string {
  const constraintBlock = constraints.length
    ? `INTERDICTIONS ABSOLUES (extraites mot pour mot du texte du client) :\n${constraints
        .map((c) => `- ${c}`)
        .join(
          '\n',
        )}\nCes éléments sont formellement exclus. Ne les réintroduis sous aucune forme, même pour satisfaire un autre besoin. Reproduis-les telles quelles dans "Extrait client" si pertinent, mais n'écris jamais le terme interdit dans une affirmation positive. Si un besoin entre en conflit avec une interdiction, n'enfreins pas l'interdiction : ajoute le conflit dans "conflicts" (questionId, forbidden, need, explanation) et laisse le champ concerné non rempli.\n`
    : "Aucune interdiction explicite n'a été relevée dans le texte du client.";


  const userAnswersBlock = userAnswers.length
    ? `VALEURS MODIFIÉES/CONFIRMÉES PAR L'UTILISATEUR (prioritaires sur propositions LLM) :\n${userAnswers
        .map((a) => `- [${a.blockId}/${a.questionId}] ${a.answer} (${a.status})`)
        .join('\n')}\nCes valeurs utilisateur priment sur toute proposition automatique. Ne les écrase pas ; conserve-les dans "answers" avec leur valeur exacte.`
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
${ragContext ? `\nCONTEXTE RAG (sources rag_spec/rag_cdc, références uniquement ; ne pas inventer) :\n${ragContext}\n` : ''}
OBJECTIF : produire une description technique compilée (CDC2) structurée en 7 blocs, en séparant STRICTEMENT ce que le client a dit de ce que tu proposes.

FORMAT "compiled" (markdown, 7 blocs obligatoires) :
### Bloc 1 — Contexte d'usage
**Extrait client :**
- ... (uniquement ce que le client a écrit ; si rien : "Non renseigné par le client")
**Propositions ingénieur (à valider) :**
- ... (proposition/valeur typique/calcul possible) — marquer chaque item "proposition" ou "à valider"

### Bloc 2 — Fonctionnel
(même structure Extrait client / Propositions ingénieur (à valider))

### Bloc 3 — Électronique
(même structure)

### Bloc 4 — Mécanique
(même structure)

### Bloc 5 — Fabrication
(même structure)

### Bloc 6 — Qualité
(même structure)

### Bloc 7 — Coût
(même structure)

RÈGLES STRICTES (F1 + hybride) :
- "Extrait client" = fidèle au texte client, aucune invention, aucune valeur déduite.
- "Propositions ingénieur (à valider)" = valeurs calculées/typiques/alternatives possibles. Chaque proposition doit être étiquetée "proposition" ou "à valider".
- Ne JAMAIS présenter une proposition comme un fait client.
- Pour les valeurs calculées (R, C, fréquence, courant, puissance...), donner la formule/justification courte.
- Si une information manque côté client, ne pas l'inventer dans "Extrait client" ; la mettre en proposition ou "à préciser".
- Ne transforme pas une interdiction en spécification positive.
- Exprime TOUS les prix, budgets et coûts en dinars tunisiens (DT / TND). N'utilise JAMAIS d'euros (€) ni de dollars ($).
- Si info ambiguë/contradictoire : la signaler dans "Extrait client" et ne pas trancher.

Règles pour "answers" (pré-remplissage des champs du formulaire) :
- Remplis un MAXIMUM de champs pour que le formulaire soit utilisable.
- Si la valeur est explicitement donnée par le client : utilise-la (status "proposed").
- Si la valeur n'est pas donnée mais peut être proposée raisonnablement (ingénierie) : propose une valeur par défaut plausible et marque status "proposed" (la proposition doit aussi apparaître dans "Propositions ingénieur (à valider)" dans "compiled").
- N'invente pas de contrainte client ; les propositions doivent rester cohérentes avec le texte client et les interdictions.
- Les multiselect (inputs, outputs, communications, standards) : liste de valeurs séparées par des virgules, parmi les options données.
- Les select (usage_type, complexity, manufacturer) : une seule valeur parmi les options.
- Les checkbox (realtime) : "oui" ou "non".
- Les number (quantity) : un nombre.

Réponds UNIQUEMENT en JSON valide, sans markdown autour du JSON :
{
  "compiled": "### Bloc 1 — Contexte d'usage\\n...",
  "answers": [
    { "blockId": "...", "questionId": "...", "answer": "valeur", "status": "proposed" }
  ],
  "conflicts": [
    { "questionId": "...", "forbidden": "...", "need": "...", "explanation": "..." }
  ]
}`;
}

export async function POST(req: Request) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    const status = message === 'Forbidden' ? 403 : 401;
    return NextResponse.json({ message }, { status });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Body JSON invalide' }, { status: 400 });
  }

  const b = (body ?? {}) as Record<string, unknown>;
  const description = typeof b.description === 'string' ? b.description.trim() : '';
  const projectName = typeof b.projectName === 'string' ? b.projectName.trim() : '';
  const userAnswers = canonicalizeAnswers(Array.isArray(b.answers) ? (b.answers as RequirementAnswer[]) : []);
  if (!description) {
    return NextResponse.json({ error: 'description requise' }, { status: 400 });
  }

  const apiKey = process.env.GROQ_API_KEY?.trim() || undefined;
  if (!hasLlmProvider()) {
    return NextResponse.json({ error: 'Aucun fournisseur LLM configuré' }, { status: 503 });
  }

  const constraints = extractNegativeConstraints(description);

  // v7 : inclut les answers utilisateur (canonicalis?s) dans prompt + cl? de cache.
  const answersHash = hashKey(JSON.stringify(userAnswers));
  const cacheKey = `pcb:compile:v7:${hashKey(`${projectName}|${description}|${answersHash}`)}`;
  let prompt = buildPrompt(projectName, description, buildQuestionList(), constraints, userAnswers);
  const cached = await getLlmCacheAsync<CompileResult>(cacheKey);
  if (cached) {
    console.info('[PCB:COMPILE] Cache hit');
    const prevSnapshot = Array.isArray(cached.answersSnapshot) ? cached.answersSnapshot : [];
    const suspectLinks = detectSuspectLinks(prevSnapshot, userAnswers);
    const answers = applySuspectLinks(cached.answers ?? [], suspectLinks);
    const contradictions = detectCrossBlockContradictions(answers);
    for (const contradiction of contradictions) {
      for (const qid of contradiction.questionIds) {
        const target = answers.find((a) => a.questionId === qid);
        if (target && target.status !== 'confirmed' && target.status !== 'missing') target.status = 'to_verify';
      }
    }
    const needsReview = (cached.needsReview ?? false) || contradictions.length > 0;
    const result: CompileResultWithSuspects & { cached: true } = {
      ...cached,
      answers,
      contradictions,
      needsReview,
      suspectLinks,
      cached: true,
    };
    return NextResponse.json(result);
  }

  const guard = acquireLlmGuard(cacheKey);
  if (!guard.ok) {
    return NextResponse.json({ error: 'Compilation déjà en cours' }, { status: 429 });
  }

  try {
    // CDC-2 (additif) : RAG M2 (rag_spec) pour enrichir CDC2->SPEC1.
    let ragSpecContext = '';
    let ragSpecHitsCount = 0;
    try {
      const ragQuery = [projectName, description, ...userAnswers.slice(0, 8).map((a) => `${a.questionId}:${a.answer}`)].filter(Boolean).join(' ').slice(0, 1200);
      const ragHits = await searchRag('rag_spec', ragQuery, 5);
      ragSpecHitsCount = ragHits.length;
      if (ragHits.length > 0) {
        ragSpecContext = ragHits.map((h, i) => `- [RAG${i + 1}] ${((h.chunk?.content || (h as unknown as { content?: string }).content || '') as string).slice(0, 350)}`).join('\n');
        prompt = buildPrompt(projectName, description, buildQuestionList(), constraints, userAnswers, ragSpecContext);
      }
      console.info('[PCB:COMPILE] RAG M2', { hits: ragSpecHitsCount, queryLen: ragQuery.length });
    } catch (e) {
      console.warn('[PCB:COMPILE] RAG M2 non bloquant', { error: e instanceof Error ? e.message : String(e) });
    }
    const toDt = (text: string): string =>
      text
        .replace(/€/g, ' DT')
        .replace(/\bEUR\b/gi, 'DT')
        .replace(/\bUSD\b/gi, 'DT');

    const questionToBlock = new Map<string, string>();
    const required: Array<{ blockId: string; questionId: string }> = [];
    for (const block of requirementBlocks) {
      if (block.id === 'summary') continue;
      for (const q of block.questions) {
        questionToBlock.set(q.id, block.id);
        if (q.required) required.push({ blockId: block.id, questionId: q.id });
      }
    }

    const buildAnswers = (rawAnswersIn: unknown): RequirementAnswer[] => {
      const out: RequirementAnswer[] = [];
      const seen = new Set<string>();
      const rawAnswers = Array.isArray(rawAnswersIn) ? rawAnswersIn : [];
      for (const a of rawAnswers) {
        if (!a || typeof a !== 'object') continue;
        const item = a as Record<string, unknown>;
        const questionId = typeof item.questionId === 'string' ? item.questionId.trim() : '';
        const answer = typeof item.answer === 'string' ? toDt(item.answer).trim() : '';
        const blockId = questionToBlock.get(questionId);
        if (!blockId || !answer || seen.has(questionId)) continue;
        seen.add(questionId);
        out.push({ blockId, questionId, answer, status: 'proposed' });
      }
      for (const q of required) {
        if (seen.has(q.questionId)) continue;
        seen.add(q.questionId);
        out.push({ blockId: q.blockId, questionId: q.questionId, answer: 'À préciser', status: 'missing' });
      }
      return out;
    };

    const applyConflictsAndViolations = (
      compiledIn: string,
      answersIn: RequirementAnswer[],
      rawConflicts: unknown,
    ) => {
      const conflicts = reconcileConflicts(rawConflicts, constraints).filter((c) => questionToBlock.has(c.questionId));
      const seen = new Set(answersIn.map((a) => a.questionId));
      for (const conflict of conflicts) {
        const existing = answersIn.find((a) => a.questionId === conflict.questionId);
        if (existing) existing.status = 'to_verify';
        else {
          const blockId = questionToBlock.get(conflict.questionId)!;
          answersIn.push({ blockId, questionId: conflict.questionId, answer: 'À préciser', status: 'to_verify' });
        }
        seen.add(conflict.questionId);
      }
      const violations = checkConstraintViolations({ compiled: compiledIn, answers: answersIn, constraints });
      for (const violation of violations) {
        const target = answersIn.find((a) => a.questionId === violation.questionId);
        if (target && target.status !== 'missing') target.status = 'to_verify';
      }
      const compiledNeutralized = neutralizeForbiddenTerms(compiledIn, constraints);
      const contradictions = detectCrossBlockContradictions(answersIn);
      for (const contradiction of contradictions) {
        for (const qid of contradiction.questionIds) {
          const target = answersIn.find((a) => a.questionId === qid);
          if (target && target.status !== 'confirmed' && target.status !== 'missing') target.status = 'to_verify';
        }
      }
      const needsReview = violations.length > 0 || conflicts.length > 0 || contradictions.length > 0;
      return { compiledNeutralized, answers: answersIn, conflicts, violations, contradictions, needsReview };
    };

    const deltaGlobalKey = globalDeltaKey(projectName, description);
    const deltaInitKey = initDeltaKey(projectName, description);
    const deltaState = await getLlmCacheAsync<DeltaState>(deltaGlobalKey);
    const deltaInit = await getLlmCacheAsync<boolean>(deltaInitKey);
    const prevSnapshot = Array.isArray(deltaState?.answersSnapshot) ? deltaState!.answersSnapshot : [];
    const impactedBlocks = impactedBlocksForChangedAnswers(prevSnapshot, userAnswers);

    let compiled = '';
    let answers: RequirementAnswer[] = [];
    let rawConflicts: unknown = [];

    let deltaFallback = false;
    const canDelta = !!deltaInit && impactedBlocks.length > 0 && typeof deltaState?.compiled === 'string' && deltaState.compiled.trim();
    if (canDelta) {
      console.info('[PCB:COMPILE] Delta path blocks=', impactedBlocks.join(','));
      compiled = deltaState!.compiled;
      // start from previous answers snapshot shape? keep existing compiled and replace impacted blocks
      // collect answers/conflicts from per-block results
      const mergedAnswers: RequirementAnswer[] = [];
      const mergedConflicts: unknown[] = [];
      let deltaFailed = false;
      for (const n of impactedBlocks) {
        const bAnswers = userAnswers.filter((a) => {
          // include answers that impact this block or belong to same category
          const cat = COMPILED_BLOC_CATEGORY[n];
          return a.blockId === cat || (n === 5 || n === 7 ? a.questionId === 'quantity' : false);
        });
        const bKey = blockCacheKey(projectName, description, n, bAnswers);
        const bCached = await getLlmCacheAsync<{ block: string; answers: RequirementAnswer[]; conflicts: CompileConflict[] }>(bKey);
        let blockRaw = bCached?.block;
        let blockAnswersOut = bCached?.answers ?? [];
        let blockConflicts = bCached?.conflicts ?? [];
        if (!blockRaw) {
          const basePromptBlock = buildBlockPrompt(n, projectName, description, buildQuestionList(), constraints, userAnswers);
          const promptBlock = ragSpecContext ? `${basePromptBlock}\n\nCONTEXTE RAG (rag_spec) :\n${ragSpecContext}` : basePromptBlock;
          const llmResB = await callGroq([{ role: 'user', content: promptBlock }], apiKey, {
            model: process.env.GROQ_MODEL,
            temperature: 0,
            maxTokens: 4096,
            timeout: 30000,
            responseFormat: 'json_object',
          });
          let parsedB: unknown;
          try { parsedB = JSON.parse(llmResB.content); } catch { parsedB = null; }
          const objB = (parsedB ?? {}) as Record<string, unknown>;
          blockRaw = typeof objB.block === 'string' ? toDt(objB.block).trim() : '';
          blockAnswersOut = Array.isArray(objB.answers) ? (objB.answers as RequirementAnswer[]) : [];
          blockConflicts = Array.isArray(objB.conflicts) ? (objB.conflicts as CompileConflict[]) : [];
          if (blockRaw) await setLlmCacheAsync(bKey, { block: blockRaw, answers: blockAnswersOut, conflicts: blockConflicts });
        }
        if (!blockRaw) { deltaFailed = true; break; }
        const nextCompiled = spliceBlock(compiled, n, blockRaw);
        compiled = nextCompiled;
        mergedAnswers.push(...blockAnswersOut);
        mergedConflicts.push(...blockConflicts);
      }
      if (deltaFailed) {
        // fallback to global
        console.warn('[PCB:COMPILE] Delta failed, fallback global');
        deltaFallback = true;
        compiled = '';
      } else {
        // merge: base = previous delta/global answers, override with block answers
        const base = Array.isArray(deltaState?.answers) ? deltaState!.answers! : [];
        answers = buildAnswers([...base, ...mergedAnswers]);
        // ensure user answers are preserved (C6-like): merge in userAnswers
        for (const ua of userAnswers) {
          const idx = answers.findIndex((a) => a.questionId === ua.questionId);
          if (idx === -1) answers.push(ua);
          else if ((answers[idx]!.status === 'proposed' || answers[idx]!.status === 'to_verify') && ua.answer.trim() && ua.answer.trim() !== answers[idx]!.answer.trim()) {
            answers[idx] = { ...answers[idx]!, answer: ua.answer, status: ua.status, blockId: ua.blockId || answers[idx]!.blockId };
          }
        }
        rawConflicts = mergedConflicts;
      }
    }

    if (!compiled) {
      // Global path (first compile, or no-delta, or delta fallback)
      const llmRes = await callGroq([{ role: 'user', content: prompt }], apiKey, {
        model: process.env.GROQ_MODEL,
        temperature: 0,
        maxTokens: 4096,
        timeout: 30000,
        responseFormat: 'json_object',
      });

      let parsed: unknown;
      try {
        parsed = JSON.parse(llmRes.content);
      } catch {
        return NextResponse.json({ error: 'Réponse LLM non-JSON' }, { status: 502 });
      }

      const obj = (parsed ?? {}) as Record<string, unknown>;
      compiled =
        typeof obj.compiled === 'string' && obj.compiled.trim()
          ? toDt(obj.compiled).trim()
          : description;
      answers = buildAnswers(obj.answers);
      // C6 global path: réinjecte les réponses utilisateur (même logique que le delta).
      for (const ua of userAnswers) {
        const idx = answers.findIndex((a) => a.questionId === ua.questionId);
        if (idx === -1) answers.push(ua);
        else if ((answers[idx]!.status === 'proposed' || answers[idx]!.status === 'to_verify') && ua.answer.trim() && ua.answer.trim() !== answers[idx]!.answer.trim()) {
          answers[idx] = { ...answers[idx]!, answer: ua.answer, status: ua.status, blockId: ua.blockId || answers[idx]!.blockId };
        }
      }
      rawConflicts = obj.conflicts;

      // write v8 snapshots for 5/7 on global compile
      const blocks = extractBlocks(compiled);
      for (const n of [5, 7]) {
        const raw = blocks.get(n);
        if (!raw) continue;
        const bAnswers = userAnswers.filter((a) => a.blockId === COMPILED_BLOC_CATEGORY[n] || a.questionId === 'quantity');
        const blockAnswersSnapshot = answers.filter((a) => a.blockId === COMPILED_BLOC_CATEGORY[n] || (n === 5 || n === 7 ? a.questionId === 'quantity' : false));
        await setLlmCacheAsync(blockCacheKey(projectName, description, n, bAnswers), { block: raw, answers: blockAnswersSnapshot, conflicts: [] });
      }
      await setLlmCacheAsync(deltaGlobalKey, { answersSnapshot: userAnswers, compiled, answers } satisfies DeltaState);
      await setLlmCacheAsync(deltaInitKey, true);
    } else {
      // delta path succeeded: update global delta state
      await setLlmCacheAsync(deltaGlobalKey, { answersSnapshot: userAnswers, compiled, answers } satisfies DeltaState);
      await setLlmCacheAsync(deltaInitKey, true);
      // also refresh v8 snapshots for impacted blocks from final compiled
      const blocks = extractBlocks(compiled);
      for (const n of impactedBlocks) {
        const raw = blocks.get(n);
        if (!raw) continue;
        const bAnswers = userAnswers.filter((a) => a.blockId === COMPILED_BLOC_CATEGORY[n] || (n === 5 || n === 7 ? a.questionId === 'quantity' : false));
        const blockAnswersSnapshot = answers.filter((a) => a.blockId === COMPILED_BLOC_CATEGORY[n] || (n === 5 || n === 7 ? a.questionId === 'quantity' : false));
        await setLlmCacheAsync(blockCacheKey(projectName, description, n, bAnswers), { block: raw, answers: blockAnswersSnapshot, conflicts: [] });
      }
    }

    const { compiledNeutralized, answers: finalAnswers, conflicts, violations, contradictions, needsReview } = applyConflictsAndViolations(compiled, answers, rawConflicts);

    const result: CompileResult = {
      compiled: compiledNeutralized,
      answers: finalAnswers,
      constraints,
      conflicts,
      violations,
      contradictions,
      needsReview,
      count: finalAnswers.length,
      answersSnapshot: userAnswers,
      ...(deltaFallback ? { deltaFallback: true } : {}),
    };

    // Une compilation à revoir n'est pas mise en cache : l'utilisateur va la
    // corriger et la prochaine tentative doit repartir du texte client.
    // contradictions = éphemère (recalculé à chaque compile), non persisté en cache v7.
    const cacheable = { ...result };
    delete (cacheable as unknown as Record<string, unknown>).contradictions;
    if (!needsReview) await setLlmCacheAsync(cacheKey, cacheable as CompileResult);
    if (!needsReview) {
      await setLlmCacheAsync(deltaGlobalKey, { answersSnapshot: userAnswers, compiled: compiledNeutralized, answers: finalAnswers } satisfies DeltaState);
    }
    const suspectLinks = detectSuspectLinks([], userAnswers); // cache miss => prevSnapshot=[]
    return NextResponse.json({ ...result, suspectLinks });
  } catch (e) {
    console.error('[PCB:COMPILE] Erreur LLM', e);
    const message =
      e instanceof Error
        ? e.message
        : typeof e === 'object' && e && 'message' in e
          ? String((e as { message: unknown }).message)
          : 'Erreur LLM';
    // 502 (Bad Gateway) masquait la vraie cause : tous les fournisseurs LLM
    // étaient épuisés/invalides. 503 + message explicite pour l'interface.
    return NextResponse.json(
      {
        error: 'Aucun fournisseur LLM disponible',
        detail: message.slice(0, 500),
      },
      { status: 503 },
    );
  } finally {
    guard.release();
  }
}
