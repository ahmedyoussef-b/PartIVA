import type { RequirementAnswer } from './types';

export const ANSWER_BLOCK_IMPACT: Record<string, number[]> = {
  quantity: [5, 7], // manufacturing, cost
};

function findAnswer(answers: RequirementAnswer[], questionId: string): RequirementAnswer | undefined {
  return answers.find((a) => a.questionId === questionId);
}

export function impactedBlocksForChangedAnswers(
  prevAnswers: RequirementAnswer[],
  nextAnswers: RequirementAnswer[],
): number[] {
  const prev = Array.isArray(prevAnswers) ? prevAnswers : [];
  const next = Array.isArray(nextAnswers) ? nextAnswers : [];
  if (prev.length === 0) return [];

  const out = new Set<number>();
  for (const [questionId, blocks] of Object.entries(ANSWER_BLOCK_IMPACT)) {
    const prevVal = (findAnswer(prev, questionId)?.answer ?? '').trim();
    const nextVal = (findAnswer(next, questionId)?.answer ?? '').trim();
    if (prevVal === nextVal) continue;
    for (const b of blocks) out.add(b);
  }
  return [...out].sort((a, b) => a - b);
}
