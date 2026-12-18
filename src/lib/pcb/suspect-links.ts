import type { RequirementAnswer } from './types';

export interface SuspectLink {
  blockCategory: string;
  questionId: string;
  reason: string;
}

export const SUSPECT_RULES: ReadonlyArray<{
  questionId: string;
  impactedBlockCategories: ReadonlyArray<string>;
  reason: string;
}> = [
  {
    questionId: 'quantity',
    impactedBlockCategories: ['manufacturing', 'cost'],
    reason: 'Quantité modifiée — vérifier fabrication et coût.',
  },
];

function findAnswer(answers: RequirementAnswer[], questionId: string): RequirementAnswer | undefined {
  return answers.find((a) => a.questionId === questionId);
}

export function detectSuspectLinks(
  prevAnswers: RequirementAnswer[],
  nextAnswers: RequirementAnswer[],
): SuspectLink[] {
  const prev = Array.isArray(prevAnswers) ? prevAnswers : [];
  const next = Array.isArray(nextAnswers) ? nextAnswers : [];
  if (prev.length === 0) return [];

  const out: SuspectLink[] = [];
  for (const rule of SUSPECT_RULES) {
    const prevA = findAnswer(prev, rule.questionId);
    const nextA = findAnswer(next, rule.questionId);
    const prevVal = (prevA?.answer ?? '').trim();
    const nextVal = (nextA?.answer ?? '').trim();
    const changed = prevVal !== nextVal;
    if (!changed) continue;
    for (const blockCategory of rule.impactedBlockCategories) {
      out.push({ blockCategory, questionId: rule.questionId, reason: rule.reason });
    }
  }

  return out.sort((a, b) => {
    const c = a.blockCategory.localeCompare(b.blockCategory);
    if (c !== 0) return c;
    return a.questionId.localeCompare(b.questionId);
  });
}
