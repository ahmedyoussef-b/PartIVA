import { beforeEach, describe, expect, it, vi } from 'vitest';

const findUnique = vi.fn();
const upsert = vi.fn();

vi.mock('@/lib/prisma', () => ({
  prisma: {
    llmDailyUsage: {
      findUnique: (...a: unknown[]) => findUnique(...a),
      upsert: (...a: unknown[]) => upsert(...a),
    },
  },
}));

import {
  addDailyTokens,
  AllLlmBudgetsExceededError,
  assertDailyBudget,
  getDailyTokens,
  getProviderBudget,
  getProvidersHealth,
  LlmBudgetExceededError,
} from './llm-budget';

describe('budget par fournisseur', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    findUnique.mockResolvedValue(null);
    upsert.mockResolvedValue({});
  });

  it('applique les plafonds par défaut demandés', () => {
    expect(getProviderBudget('groq')).toBe(200_000);
    expect(getProviderBudget('google')).toBe(1_000_000);
    expect(getProviderBudget('gemini')).toBe(1_000_000);
    expect(getProviderBudget('cerebras')).toBe(1_000_000);
  });

  it('isole les compteurs entre fournisseurs', async () => {
    addDailyTokens(15_000, 'provider-a-test');
    addDailyTokens(4_000, 'provider-b-test');
    expect(await getDailyTokens('provider-a-test')).toBe(15_000);
    expect(await getDailyTokens('provider-b-test')).toBe(4_000);
    await new Promise((resolve) => setTimeout(resolve, 0)); // écriture DB best-effort
    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          day_provider: expect.objectContaining({ provider: 'provider-b-test' }),
        }),
      }),
    );
  });

  it('refuse seulement le fournisseur épuisé', async () => {
    addDailyTokens(getProviderBudget('provider-c-test'), 'provider-c-test');
    await expect(assertDailyBudget('provider-c-test')).rejects.toBeInstanceOf(
      LlmBudgetExceededError,
    );
    await expect(assertDailyBudget('provider-d-test')).resolves.toBeUndefined();
  });

  it('expose la santé avec Used/Budget et l’état épuisé', async () => {
    addDailyTokens(15_000, 'provider-e-test');
    addDailyTokens(300_000, 'provider-f-test');
    const health = await getProvidersHealth(['provider-e-test', 'provider-f-test']);
    expect(health[0]).toMatchObject({ used: 15_000, ok: true, exhausted: false });
    expect(health[1]).toMatchObject({ used: 300_000, ok: false, exhausted: true });
  });

  it('porte le message clair quand tous les budgets sont épuisés', () => {
    const error = new AllLlmBudgetsExceededError(['groq', 'google']);
    expect(error.message).toContain('Tous les budgets LLM sont épuisés');
    expect(error.message).toContain('réessayer demain');
    expect(error.providers).toEqual(['groq', 'google']);
  });
});
