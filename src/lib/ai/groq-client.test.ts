import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { assertBudget, addTokens, LlmBudgetExceededError, AllLlmBudgetsExceededError } = vi.hoisted(
  () => ({
    assertBudget: vi.fn(),
    addTokens: vi.fn(),
    LlmBudgetExceededError: class LlmBudgetExceededError extends Error {
      constructor(
        readonly limit: number,
        readonly provider: string,
      ) {
        super(`budget exceeded ${provider}`);
      }
    },
    AllLlmBudgetsExceededError: class AllLlmBudgetsExceededError extends Error {
      constructor(readonly providers: string[]) {
        super(
          'Tous les budgets LLM sont épuisés. Veuillez réessayer demain ou contacter l’administrateur.',
        );
      }
    },
  }),
);

vi.mock('@/lib/utils/llm-budget', () => ({
  assertDailyBudget: (...a: unknown[]) => assertBudget(...a),
  addDailyTokens: (...a: unknown[]) => addTokens(...a),
  LlmBudgetExceededError,
  AllLlmBudgetsExceededError,
}));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    llmProviderCooldown: {
      findUnique: vi.fn().mockResolvedValue(null),
      upsert: vi.fn().mockResolvedValue({}),
      delete: vi.fn().mockResolvedValue({}),
    },
  },
}));

import { callGroq, listProviderNames } from './groq-client';

function okResponse() {
  return {
    ok: true,
    status: 200,
    statusText: 'OK',
    json: async () => ({
      model: 'gemini-test',
      choices: [{ message: { content: '{"ok":true}' } }],
      usage: { prompt_tokens: 5, completion_tokens: 5, total_tokens: 10 },
    }),
  };
}

describe('callGroq — budget par fournisseur', () => {
  const saved = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.GROQ_API_KEY = 'groq-key';
    process.env.GOOGLE_GENAI_API_KEY = 'google-key';
    delete process.env.AI_MOCK;
    global.fetch = vi.fn().mockResolvedValue(okResponse()) as unknown as typeof fetch;
  });

  afterEach(() => {
    for (const key of ['GROQ_API_KEY', 'GOOGLE_GENAI_API_KEY', 'AI_MOCK']) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });

  it('bascule vers Gemini quand Groq a épuisé son budget', async () => {
    assertBudget.mockImplementation((provider: string) => {
      if (provider === 'groq') throw new LlmBudgetExceededError(200_000, 'groq');
      return Promise.resolve();
    });
    const result = await callGroq([{ role: 'user', content: 'test' }]);
    expect(result.provider).toBe('google');
    expect(assertBudget).toHaveBeenCalledWith('groq');
    expect(assertBudget).toHaveBeenCalledWith('google');
    expect(addTokens).toHaveBeenCalledWith(10, 'google');
  });

  it('renvoie le message clair si tous les fournisseurs sont épuisés', async () => {
    assertBudget.mockImplementation((provider: string) => {
      throw new LlmBudgetExceededError(1, provider);
    });
    const names = listProviderNames();
    expect(names).toEqual(expect.arrayContaining(['groq', 'google']));
    await expect(callGroq([{ role: 'user', content: 'test' }])).rejects.toThrow(
      'Tous les budgets LLM sont épuisés',
    );
  });
});
