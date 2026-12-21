import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { getCurrentUserMock, rateLimitMock, acquireLlmGuardMock, getLlmCacheAsyncMock, setLlmCacheAsyncMock, getProviderMock, providerChatMock } = vi.hoisted(() => ({
  getCurrentUserMock: vi.fn(),
  rateLimitMock: vi.fn(),
  acquireLlmGuardMock: vi.fn(),
  getLlmCacheAsyncMock: vi.fn(),
  setLlmCacheAsyncMock: vi.fn(),
  getProviderMock: vi.fn(),
  providerChatMock: vi.fn(),
}));

vi.mock('@/lib/auth-server', () => ({
  getCurrentUser: getCurrentUserMock,
}));

vi.mock('@/lib/utils/rate-limit', () => ({
  rateLimit: rateLimitMock,
}));

vi.mock('@/lib/utils/llm-guard', () => ({
  acquireLlmGuard: acquireLlmGuardMock,
  hashKey: (s: string) => `hash:${s}`,
}));

vi.mock('@/lib/utils/llm-cache', () => ({
  getLlmCacheAsync: getLlmCacheAsyncMock,
  setLlmCacheAsync: setLlmCacheAsyncMock,
}));

vi.mock('@/lib/ai/providers', () => ({
  getProvider: getProviderMock,
}));

import { POST } from './route';

function makeReq(body: unknown) {
  return new Request('http://localhost/api/ai/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('POST /api/ai/chat', () => {
  const originalAiMock = process.env.AI_MOCK;

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.AI_MOCK;
    getCurrentUserMock.mockResolvedValue({ id: 'user-1' });
    rateLimitMock.mockReturnValue({ ok: true, retryAfter: 0 });
    getLlmCacheAsyncMock.mockResolvedValue(null);
    setLlmCacheAsyncMock.mockResolvedValue(undefined);
    acquireLlmGuardMock.mockReturnValue({ ok: true, release: vi.fn() });
    providerChatMock.mockResolvedValue('hi from mock');
    getProviderMock.mockReturnValue({
      id: 'groq',
      name: 'Groq',
      isAvailable: true,
      chat: providerChatMock,
    });
  });

  afterEach(() => {
    if (originalAiMock === undefined) delete process.env.AI_MOCK;
    else process.env.AI_MOCK = originalAiMock;
  });

  it('retourne un mock deterministe quand AI_MOCK=true (sans appel provider)', async () => {
    process.env.AI_MOCK = 'true';

    const res = await POST(makeReq({ message: 'hello' }));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json).toEqual({ reply: '[MOCK] hello', source: 'mock' });
    expect(getProviderMock).not.toHaveBeenCalled();
    expect(providerChatMock).not.toHaveBeenCalled();
  });

  it('appelle le provider disponible et retourne la reponse', async () => {
    const res = await POST(makeReq({ message: 'hello', context: { a: 1 } }));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json).toEqual({ reply: 'hi from mock', source: 'groq' });
    expect(getProviderMock).toHaveBeenCalledTimes(1);
    expect(providerChatMock).toHaveBeenCalledTimes(1);
    expect(providerChatMock).toHaveBeenCalledWith([{ role: 'user', content: 'hello' }], { a: 1 });
  });

  it('retourne indisponible quand le provider nest pas disponible', async () => {
    getProviderMock.mockReturnValue({
      id: 'groq',
      name: 'Groq',
      isAvailable: false,
      chat: providerChatMock,
    });

    const res = await POST(makeReq({ message: 'hello' }));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json).toEqual({ reply: 'Groq indisponible', source: 'mock' });
    expect(providerChatMock).not.toHaveBeenCalled();
  });

  it('retourne 401 quand auth echoue', async () => {
    getCurrentUserMock.mockResolvedValue(null);

    const res = await POST(makeReq({ message: 'hello' }));
    const json = await res.json();

    expect(res.status).toBe(401);
    expect(json).toEqual({ reply: 'Non authentifié', source: 'mock' });
  });

  it('retourne 429 quand le rate limit est depasse', async () => {
    rateLimitMock.mockReturnValue({ ok: false, retryAfter: 12 });

    const res = await POST(makeReq({ message: 'hello' }));
    const json = await res.json();

    expect(res.status).toBe(429);
    expect(json).toEqual({ reply: 'Trop de requêtes, réessayez plus tard', source: 'mock' });
    expect(res.headers.get('Retry-After')).toBe('12');
  });
});
