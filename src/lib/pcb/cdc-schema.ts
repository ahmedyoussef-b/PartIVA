import { requirementBlocks } from './requirement-blocks';
import type { RequirementAnswer, RequirementBlock, RequirementQuestion, RequirementStatus } from './types';

type RequirementSource = 'extracted' | 'proposed' | 'default' | 'user';

export const CDC_SCHEMA_VERSION = 'cdc-schema-v1';
export const CDC_PROMPT_VERSION = 'v5.5';

export interface CdcSchemaBlock extends RequirementBlock {
  order: number;
  category: string; // mapping CDC/BDD
}

export interface CdcQuestionRef {
  blockId: string;
  blockTitle: string;
  questionId: string;
  label: string;
  type: RequirementQuestion['type'];
  options?: string[];
  required: boolean;
  category: string;
}

const BLOCK_CATEGORY: Record<string, string> = {
  usage: 'usage',
  functions: 'function',
  processing: 'processing',
  mechanical: 'mechanical',
  manufacturing: 'manufacturing',
  quality: 'quality',
  summary: 'summary',
};

export const cdcSchemaBlocks: CdcSchemaBlock[] = requirementBlocks.map((b, i) => ({
  ...b,
  order: i + 1,
  category: BLOCK_CATEGORY[b.id] ?? b.id,
}));

// Blocs porteurs de questions (exclut summary pure UI)
export const cdcQuestionBlocks: CdcSchemaBlock[] = cdcSchemaBlocks.filter((b) => b.questions.length > 0);

export function getCdcQuestionRefs(): CdcQuestionRef[] {
  const refs: CdcQuestionRef[] = [];
  for (const block of cdcQuestionBlocks) {
    for (const q of block.questions) {
      refs.push({
        blockId: block.id,
        blockTitle: block.title,
        questionId: q.id,
        label: q.label,
        type: q.type,
        options: q.options,
        required: q.required,
        category: block.category,
      });
    }
  }
  return refs;
}

export function getQuestionRef(questionId: string): CdcQuestionRef | undefined {
  return getCdcQuestionRefs().find((q) => q.questionId === questionId);
}

export function getBlockByQuestionId(questionId: string): CdcSchemaBlock | undefined {
  const ref = getQuestionRef(questionId);
  if (!ref) return undefined;
  return cdcQuestionBlocks.find((b) => b.id === ref.blockId);
}

export function buildQuestionListForPrompt(): string {
  const lines: string[] = [];
  for (const block of cdcQuestionBlocks) {
    lines.push(`\n## ${block.title} (blockId="${block.id}", category="${block.category}")`);
    for (const q of block.questions) {
      const opts = q.options ? ` | options: ${q.options.join(', ')}` : '';
      const req = q.required ? ' | REQUIS' : '';
      lines.push(`- blockId="${block.id}", questionId="${q.id}" : ${q.label}${opts}${req}`);
    }
  }
  return lines.join('\n');
}

export function buildCompiledBlockTemplate(): string {
  return cdcQuestionBlocks
    .map((b) => `### Bloc ${b.order} — ${b.title}\n- ...`)
    .join('\n\n');
}

const VALID_STATUS = new Set<RequirementStatus>(['confirmed', 'proposed', 'to_verify', 'missing']);
const VALID_SOURCE = new Set<RequirementSource>(['extracted', 'proposed', 'default', 'user']);

export interface NormalizedAnswer extends RequirementAnswer {
  source: RequirementSource;
  confidence?: number;
  evidence?: string;
}

export function normalizeAnswer(raw: unknown): NormalizedAnswer | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  const questionId = typeof item.questionId === 'string' ? item.questionId.trim() : '';
  const ref = getQuestionRef(questionId);
  if (!ref) return null;
  const answer = typeof item.answer === 'string' ? item.answer.trim() : '';
  if (!answer) return null;
  const statusRaw = typeof item.status === 'string' ? item.status : 'proposed';
  // M1 ne confirme jamais : confirmed -> proposed
  const status: RequirementStatus = statusRaw === 'confirmed' ? 'proposed' : (VALID_STATUS.has(statusRaw as RequirementStatus) ? (statusRaw as RequirementStatus) : 'proposed');
  const sourceRaw = typeof item.source === 'string' ? item.source : 'proposed';
  const source: RequirementSource = VALID_SOURCE.has(sourceRaw as RequirementSource) ? (sourceRaw as RequirementSource) : 'proposed';
  const confidence = typeof item.confidence === 'number' && Number.isFinite(item.confidence)
    ? Math.max(0, Math.min(1, item.confidence))
    : undefined;
  const evidence = typeof item.evidence === 'string' && item.evidence.trim() ? item.evidence.trim().slice(0, 240) : undefined;
  return {
    blockId: ref.blockId,
    questionId: ref.questionId,
    answer,
    status,
    source,
    ...(confidence !== undefined ? { confidence } : {}),
    ...(evidence ? { evidence } : {}),
  };
}

export function buildMissingQuestions(answers: NormalizedAnswer[]): Array<{ blockId: string; questionId: string; question: string; reason: 'missing' | 'ambiguous' | 'conflict' }> {
  const byQ = new Map(answers.map((a) => [a.questionId, a]));
  const out: Array<{ blockId: string; questionId: string; question: string; reason: 'missing' | 'ambiguous' | 'conflict' }> = [];
  for (const ref of getCdcQuestionRefs()) {
    const a = byQ.get(ref.questionId);
    if (!a) {
      out.push({ blockId: ref.blockId, questionId: ref.questionId, question: ref.label, reason: 'missing' });
      continue;
    }
    if (a.status === 'missing' || a.status === 'to_verify' || /preciser|a confirmer|à préciser|a preciser/i.test(a.answer)) {
      out.push({ blockId: ref.blockId, questionId: ref.questionId, question: ref.label, reason: a.status === 'missing' ? 'missing' : 'ambiguous' });
    }
  }
  return out;
}
