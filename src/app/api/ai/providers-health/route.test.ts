import { beforeEach, describe, expect, it, vi } from 'vitest';

const requireAdminMock = vi.fn();
const listNames = vi.fn();
const health = vi.fn();

vi.mock('@/lib/auth-admin', () => ({
  requireAdmin: (...a: unknown[]) => requireAdminMock(...a),
}));
vi.mock('@/lib/ai/groq-client', () => ({
  listProviderNames: (...a: unknown[]) => listNames(...a),
}));
vi.mock('@/lib/utils/llm-budget', () => ({
  getProvidersHealth: (...a: unknown[]) => health(...a),
  AllLlmBudgetsExceededError: class extends Error {
    constructor() {
      super(
        'Tous les budgets LLM sont épuisés. Veuillez réessayer demain ou contacter l’administrateur.',
      );
    }
  },
}));

import { GET } from './route';

describe('GET /api/ai/providers-health', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireAdminMock.mockResolvedValue({ role: 'ADMIN' });
    listNames.mockReturnValue(['groq', 'google', 'cerebras']);
    health.mockResolvedValue([
      { provider: 'groq', used: 15_000, budget: 200_000, ok: true, exhausted: false },
      { provider: 'google', used: 10_000, budget: 1_000_000, ok: true, exhausted: false },
      { provider: 'cerebras', used: 1_000_000, budget: 1_000_000, ok: false, exhausted: true },
    ]);
  });

  it('renvoie la santé sans secret et avec cache no-store', async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toContain('no-store');
    const body = (await res.json()) as {
      providers: Array<{ provider: string }>;
      allExhausted: boolean;
    };
    expect(body.providers).toHaveLength(3);
    expect(body.allExhausted).toBe(false);
  });

  it('affiche le message clair si tous les fournisseurs sont épuisés', async () => {
    health.mockResolvedValue([
      { provider: 'groq', used: 200_000, budget: 200_000, ok: false, exhausted: true },
    ]);
    listNames.mockReturnValue(['groq']);
    const res = await GET();
    const body = (await res.json()) as { allExhausted: boolean; message: string };
    expect(body.allExhausted).toBe(true);
    expect(body.message).toContain('Tous les budgets LLM sont épuisés');
  });

  it('exige un administrateur', async () => {
    requireAdminMock.mockRejectedValue(new Error('Unauthorized'));
    const res = await GET();
    expect(res.status).toBe(401);
  });
});
