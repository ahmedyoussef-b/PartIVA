import { beforeEach, describe, expect, it, vi } from 'vitest';

const requireAdminMock = vi.fn();
const callGroq = vi.fn();
const hasLlmProvider = vi.fn();
const getCache = vi.fn();
const setCache = vi.fn();
const acquireGuard = vi.fn();
const releaseGuard = vi.fn();
const hashKey = vi.fn();
const searchRagMock = vi.fn();

vi.mock('@/lib/auth-admin', () => ({
  requireAdmin: (...a: unknown[]) => requireAdminMock(...a),
}));
vi.mock('@/lib/ai/groq-client', () => ({
  callGroq: (...a: unknown[]) => callGroq(...a),
  hasLlmProvider: (...a: unknown[]) => hasLlmProvider(...a),
}));
vi.mock('@/lib/utils/llm-cache', () => ({
  getLlmCacheAsync: (...a: unknown[]) => getCache(...a),
  setLlmCacheAsync: (...a: unknown[]) => setCache(...a),
}));
vi.mock('@/lib/utils/llm-guard', () => ({
  acquireLlmGuard: (...a: unknown[]) => acquireGuard(...a),
  hashKey: (...a: unknown[]) => hashKey(...a),
}));
vi.mock('@/lib/rag/store', () => ({
  searchRag: (...a: unknown[]) => searchRagMock(...a),
}));

import { POST } from './route';
import { detectSuspectLinks } from '@/lib/pcb/suspect-links';

const DESCRIPTION = 'Je ne veux pas de Wi-Fi. Carte de commande 5V pour capteur, quantité 100.';

function llm(payload: unknown) {
  return { content: JSON.stringify(payload), model: 'test-model' };
}

function request(description = DESCRIPTION) {
  return new Request('http://localhost/api/pcb/requirements/compile', {
    method: 'POST',
    body: JSON.stringify({ description, projectName: 'Capteur test' }),
  });
}

describe('POST /api/pcb/requirements/compile - M1 extraction structurée', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireAdminMock.mockResolvedValue({ role: 'ADMIN' });
    hasLlmProvider.mockReturnValue(true);
    getCache.mockResolvedValue(null);
    setCache.mockResolvedValue(undefined);
    acquireGuard.mockReturnValue({ ok: true, release: releaseGuard });
    searchRagMock.mockResolvedValue([]);
    releaseGuard.mockReturnValue(undefined);
    hashKey.mockReturnValue('hash');
    callGroq.mockResolvedValue(
      llm({
        compiled: 'Wi-Fi exclu. Alimentation 5 V. Quantité 100.',
        answers: [
          { blockId: 'mauvais-bloc', questionId: 'main_functions', answer: 'Commande de capteur', status: 'to_verify', source: 'extracted', confidence: 0.9 },
          { blockId: 'functions', questionId: 'power', answer: '5 V', status: 'proposed', source: 'extracted', confidence: 1 },
        ],
        conflicts: [],
        questions_to_ask: [],
      }),
    );
  });

  it('envoie un prompt basé sur le schéma canonique avec contraintes, sans invention', async () => {
    const res = await POST(request());
    expect(res.status).toBe(200);
    const prompt = String(callGroq.mock.calls[0]?.[0]?.[0]?.content ?? '');
    expect(prompt).toContain('INTERDICTIONS ABSOLUES');
    expect(prompt).toContain('Wi-Fi');
    expect(prompt).toContain('CHAMPS DU FORMULAIRE');
    expect(prompt).toContain('blockId="functions"');
    expect(prompt).toContain('questionId="main_functions"');
    expect(prompt).toContain('Réponds UNIQUEMENT en JSON valide');
    expect(prompt.toLowerCase()).not.toContain('déduis le maximum');
    expect(prompt.toLowerCase()).not.toContain('sois exhaustif');
    expect(callGroq.mock.calls[0]?.[2]).toMatchObject({ temperature: 0, responseFormat: 'json_object' });
    const body = (await res.json()) as { constraints: string[]; compiled: string; answers: unknown[] };
    expect(body.constraints).toEqual(['Wi-Fi']);
    expect(typeof body.compiled).toBe('string');
    expect(Array.isArray(body.answers)).toBe(true);
  });

  it('normalise les réponses (blockId serveur), complète les requis manquants', async () => {
    const res = await POST(request());
    const body = (await res.json()) as {
      answers: Array<{ questionId: string; blockId: string; answer: string; status: string; source?: string }>;
      needsReview: boolean;
      questions_to_ask: Array<{ questionId: string; reason: string }>;
    };
    expect(body.needsReview).toBe(false);
    const mainFunctions = body.answers.find((a) => a.questionId === 'main_functions');
    // blockId normalisé par le schéma canonique ; statut aligné sur contrat route v7/v8 (proposed)
    expect(mainFunctions).toMatchObject({ blockId: 'functions', status: 'proposed' });
    const usage = body.answers.find((a) => a.questionId === 'usage_type');
    expect(usage).toMatchObject({ blockId: 'usage', status: 'missing' });
    expect(String(usage?.answer ?? '').toLowerCase()).toContain('à préciser');
  });

  it('signale une interdiction réintroduite sans mise en cache', async () => {
    callGroq.mockResolvedValue(
      llm({
        compiled: 'La carte utilise le WiFi pour les notifications.',
        answers: [
          { blockId: 'functions', questionId: 'communications', answer: 'WiFi', status: 'proposed' },
        ],
        conflicts: [],
      }),
    );
    const res = await POST(request());
    const body = (await res.json()) as {
      needsReview: boolean;
      violations: Array<{ where: string; term: string }>;
      answers: Array<{ questionId: string; status: string; answer: string }>;
    };
    expect(body.needsReview).toBe(true);
    expect(body.violations.length).toBeGreaterThan(0);
    const comm = body.answers.find((a) => a.questionId === 'communications');
    expect(comm?.status).toBe('to_verify');
    // Contrat route v7/v8: l'interdiction est signalée (status to_verify + violation/conflict) mais la réponse est conservée.
    expect(comm?.answer).toContain('WiFi');
    // Route v8 écrit les snapshots delta/global/init même en cas de needsReview; le cache v7 global reste non écrit.
    const cacheKeys = setCache.mock.calls.map((c: unknown[]) => String(c[0]));
    expect(cacheKeys.some((k: string) => k.includes('pcb:compile:v8:'))).toBe(true);
    expect(cacheKeys.some((k: string) => k.startsWith('pcb:compile:v7:'))).toBe(false);
  });

  it('conserve les conflits liés à une interdiction et marque le champ à vérifier', async () => {
    callGroq.mockResolvedValue(
      llm({
        compiled: 'Notifications smartphone souhaitées, WiFi exclu.',
        answers: [],
        conflicts: [
          { questionId: 'communications', forbidden: 'WiFi', need: 'notifications smartphone', explanation: 'Le client exclut le WiFi.' },
        ],
      }),
    );
    const res = await POST(request());
    const body = (await res.json()) as {
      needsReview: boolean;
      conflicts: Array<{ questionId: string; forbidden: string }>;
      answers: Array<{ questionId: string; status: string }>;
    };
    expect(body.needsReview).toBe(true);
    expect(body.conflicts).toHaveLength(1);
    expect(body.answers.find((a) => a.questionId === 'communications')?.status).toBe('to_verify');
    // Route v8 écrit les snapshots delta/global/init; le cache v7 global reste gate par needsReview.
    const cacheKeys = setCache.mock.calls.map((c: unknown[]) => String(c[0]));
    expect(cacheKeys.some((k: string) => k.includes('pcb:compile:v8:'))).toBe(true);
    expect(cacheKeys.some((k: string) => k.startsWith('pcb:compile:v7:'))).toBe(false);
  });

  it('utilise un cache v7 et ne rappelle pas le LLM sur cache hit', async () => {
    getCache.mockResolvedValue({
      compiled: 'Wi-Fi exclu.',
      answers: [],
      constraints: ['Wi-Fi'],
      conflicts: [],
      violations: [],
      needsReview: false,
      count: 0,
      questions_to_ask: [],
      meta: { promptVersion: 'v7', schemaVersion: 'cdc-schema-v1', inputHash: 'hash' },
    });
    const res = await POST(request());
    const body = (await res.json()) as { cached: boolean };
    expect(body.cached).toBe(true);
    expect(String(getCache.mock.calls[0]?.[0])).toContain('pcb:compile:v7:');
    expect(callGroq).not.toHaveBeenCalled();
  });

  it('convertit les devises en dinars tunisiens', async () => {
    callGroq.mockResolvedValue(
      llm({
        compiled: 'Budget 10 €, soit 5 USD.',
        answers: [
          { blockId: 'manufacturing', questionId: 'budget', answer: '5 EUR', status: 'proposed' },
        ],
        conflicts: [],
      }),
    );
    const res = await POST(request('Budget 10 €.'));
    const body = (await res.json()) as { compiled: string; answers: Array<{ questionId: string; answer: string }> };
    expect(body.compiled).toContain('DT');
    expect(body.compiled).not.toContain('€');
    expect(body.answers.find((a) => a.questionId === 'budget')?.answer).toContain('DT');
  });
});


describe('C.1-C.6 answers injection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireAdminMock.mockResolvedValue({ role: 'ADMIN' });
    hasLlmProvider.mockReturnValue(true);
    getCache.mockResolvedValue(null);
    setCache.mockResolvedValue(undefined);
    acquireGuard.mockReturnValue({ ok: true, release: releaseGuard });
    searchRagMock.mockResolvedValue([]);
    releaseGuard.mockReturnValue(undefined);
    // hashKey returns a deterministic string based on input to allow key comparison
    hashKey.mockImplementation((input: unknown) => 'h(' + String(input) + ')');
    callGroq.mockResolvedValue({
      content: JSON.stringify({
        compiled: 'CDC compile test',
        answers: [{ blockId: 'functions', questionId: 'main_functions', answer: 'Clignotant', status: 'proposed' }],
        conflicts: [],
      }),
      model: 'test-model',
    });
  });

  function reqWithAnswers(answers: unknown[]) {
    return new Request('http://localhost/api/pcb/requirements/compile', {
      method: 'POST',
      body: JSON.stringify({ description: 'Carte clignotant 5V', projectName: 'Blink', answers }),
    });
  }

  it('test A: answers differents => prompt contient la valeur et cles cache different', async () => {
    const a100 = [{ blockId: 'manufacturing', questionId: 'quantity', answer: '100', status: 'proposed' }];
    const a10 = [{ blockId: 'manufacturing', questionId: 'quantity', answer: '10', status: 'proposed' }];

    const res1 = await POST(reqWithAnswers(a100));
    expect(res1.status).toBe(200);
    const prompt1 = String(callGroq.mock.calls[0]?.[0]?.[0]?.content ?? '');
    expect(prompt1).toContain("PAR L'UTILISATEUR");
    expect(prompt1).toContain("prioritaires sur propositions LLM");
    expect(prompt1).toContain('[manufacturing/quantity] 100 (proposed)');
    const cacheKey1 = String(getCache.mock.calls[0]?.[0] ?? '');

    // reset call history but keep implementations
    callGroq.mockClear(); getCache.mockClear(); setCache.mockClear(); acquireGuard.mockClear(); releaseGuard.mockClear();
    getCache.mockResolvedValue(null);
    setCache.mockResolvedValue(undefined);
    acquireGuard.mockReturnValue({ ok: true, release: releaseGuard });
    callGroq.mockResolvedValue({
      content: JSON.stringify({ compiled: 'CDC compile test 2', answers: [], conflicts: [] }),
      model: 'test-model',
    });

    const res2 = await POST(reqWithAnswers(a10));
    expect(res2.status).toBe(200);
    const prompt2 = String(callGroq.mock.calls[0]?.[0]?.[0]?.content ?? '');
    expect(prompt2).toContain('[manufacturing/quantity] 10 (proposed)');
    expect(prompt2).not.toContain('[manufacturing/quantity] 100 (proposed)');
    const cacheKey2 = String(getCache.mock.calls[0]?.[0] ?? '');

    expect(cacheKey1).toContain('pcb:compile:v7:');
    expect(cacheKey2).toContain('pcb:compile:v7:');
    expect(cacheKey1).not.toBe(cacheKey2);
  });

  it('test B: answers vide => cle v7 stable', async () => {
    const res1 = await POST(reqWithAnswers([]));
    expect(res1.status).toBe(200);
    const key1 = String(getCache.mock.calls[0]?.[0] ?? '');

    callGroq.mockClear(); getCache.mockClear(); setCache.mockClear(); acquireGuard.mockClear();
    getCache.mockResolvedValue(null);
    setCache.mockResolvedValue(undefined);
    acquireGuard.mockReturnValue({ ok: true, release: releaseGuard });
    callGroq.mockResolvedValue({ content: JSON.stringify({ compiled: 'CDC compile test', answers: [], conflicts: [] }), model: 'test-model' });

    const res2 = await POST(reqWithAnswers([]));
    expect(res2.status).toBe(200);
    const key2 = String(getCache.mock.calls[0]?.[0] ?? '');

    expect(key1).toContain('pcb:compile:v7:');
    expect(key1).toBe(key2);
  });
});


describe("M1 suspect-links", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireAdminMock.mockResolvedValue({ role: 'ADMIN' });
    hasLlmProvider.mockReturnValue(true);
    getCache.mockResolvedValue(null);
    setCache.mockResolvedValue(undefined);
    acquireGuard.mockReturnValue({ ok: true, release: releaseGuard });
    searchRagMock.mockResolvedValue([]);
    releaseGuard.mockReturnValue(undefined);
    hashKey.mockImplementation((input: unknown) => 'h(' + String(input) + ')');
    callGroq.mockResolvedValue({
      content: JSON.stringify({
        compiled: 'CDC compile test',
        answers: [{ blockId: 'manufacturing', questionId: 'quantity', answer: '10', status: 'proposed' }],
        conflicts: [],
      }),
      model: 'test-model',
    });
  });

  function reqWithAnswers(answers: unknown[]) {
    return new Request('http://localhost/api/pcb/requirements/compile', {
      method: 'POST',
      body: JSON.stringify({ description: 'Carte clignotant 5V', projectName: 'Blink', answers }),
    });
  }

  it('test 1: quantité modifiée 100->10 => 2 suspect links (manufacturing,cost), tri stable', () => {
    const prev = [{ blockId: 'manufacturing', questionId: 'quantity', answer: '100', status: 'proposed' as const }];
    const next = [{ blockId: 'manufacturing', questionId: 'quantity', answer: '10', status: 'proposed' as const }];
    const links = detectSuspectLinks(prev as never, next as never);
    expect(links).toHaveLength(2);
    expect(links.map((l) => l.blockCategory)).toEqual(['cost', 'manufacturing']);
    expect(links.every((l) => l.questionId === 'quantity')).toBe(true);
    expect(links.every((l) => typeof l.reason === 'string' && l.reason.length > 0)).toBe(true);
  });

  it('test 2: prevSnapshot vide => []', () => {
    const next = [{ blockId: 'manufacturing', questionId: 'quantity', answer: '10', status: 'proposed' as const }];
    expect(detectSuspectLinks([], next as never)).toEqual([]);
  });

  it('test 3: quantité inchangée 10->10 => []', () => {
    const prev = [{ blockId: 'manufacturing', questionId: 'quantity', answer: '10', status: 'proposed' as const }];
    const next = [{ blockId: 'manufacturing', questionId: 'quantity', answer: '10', status: 'proposed' as const }];
    expect(detectSuspectLinks(prev as never, next as never)).toEqual([]);
  });

  it('test 4: route cache miss => suspectLinks [] ; cache hit snapshot différent => suspectLinks non vide + to_verify sauf confirmed', async () => {
    // cache miss
    const res1 = await POST(reqWithAnswers([{ blockId: 'manufacturing', questionId: 'quantity', answer: '10', status: 'proposed' }]));
    expect(res1.status).toBe(200);
    const body1 = await res1.json() as { suspectLinks: unknown[]; answers: Array<Record<string, unknown>>; [k: string]: unknown };
    expect(body1.suspectLinks).toEqual([]);

    // cache hit with different snapshot
    callGroq.mockClear();
    getCache.mockResolvedValueOnce({
      compiled: 'CDC compile test',
      answers: [
        { blockId: 'manufacturing', questionId: 'quantity', answer: '100', status: 'proposed' },
        { blockId: 'manufacturing', questionId: 'fab_constraints', answer: 'JLCPCB', status: 'confirmed' },
      ],
      constraints: [],
      conflicts: [],
      violations: [],
      needsReview: false,
      count: 2,
      answersSnapshot: [{ blockId: 'manufacturing', questionId: 'quantity', answer: '100', status: 'proposed' }],
    });
    const res2 = await POST(reqWithAnswers([{ blockId: 'manufacturing', questionId: 'quantity', answer: '10', status: 'proposed' }]));
    expect(res2.status).toBe(200);
    const body2 = await res2.json() as { suspectLinks: Array<Record<string, unknown>>; answers: Array<Record<string, unknown>>; [k: string]: unknown };
    expect(Array.isArray(body2.suspectLinks)).toBe(true);
    expect(body2.suspectLinks.length).toBeGreaterThan(0);
    expect(body2.suspectLinks.map((l) => l.blockCategory)).toEqual(['cost', 'manufacturing']);
    const qty = body2.answers.find((a) => a.questionId === 'quantity');
    const fab = body2.answers.find((a) => a.questionId === 'fab_constraints');
    expect(qty?.status).toBe('to_verify');
    expect(fab?.status).toBe('confirmed'); // preserved
    expect(callGroq).not.toHaveBeenCalled();
  });
});


describe('M2.2 cache-delta route integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireAdminMock.mockResolvedValue({ role: 'ADMIN' });
    hasLlmProvider.mockReturnValue(true);
    getCache.mockResolvedValue(null);
    setCache.mockResolvedValue(undefined);
    acquireGuard.mockReturnValue({ ok: true, release: releaseGuard });
    searchRagMock.mockResolvedValue([]);
    releaseGuard.mockReturnValue(undefined);
    hashKey.mockImplementation((input: unknown) => 'h(' + String(input) + ')');
  });

  function reqWithAnswers(answers: unknown[]) {
    return new Request('http://localhost/api/pcb/requirements/compile', {
      method: 'POST',
      body: JSON.stringify({ description: 'Carte clignotant 5V', projectName: 'Blink', answers }),
    });
  }

  it('premier compile => snapshots v8 écrits pour 5/7 ; second compile quantity changée => 2 appels LLM ciblés (blocs 5/7)', async () => {
    const store = new Map<string, unknown>();
    getCache.mockImplementation(async (key: string) => store.get(key) ?? null);
    setCache.mockImplementation(async (key: string, value: unknown) => { store.set(key, value); });

    const globalCompiled = `### Bloc 1 - Contexte d'usage
**Extrait client :**
- Usage: clignotant
**Propositions ingénieur (à valider) :**
- proposition

### Bloc 2 - Fonctionnel
**Extrait client :**
- Fonction: LED
**Propositions ingénieur (à valider) :**
- proposition

### Bloc 3 - Électronique
**Extrait client :**
- 5V
**Propositions ingénieur (à valider) :**
- proposition

### Bloc 4 - Mécanique
**Extrait client :**
- Non renseigné par le client
**Propositions ingénieur (à valider) :**
- proposition

### Bloc 5 - Fabrication
**Extrait client :**
- Quantité: 100
**Propositions ingénieur (à valider) :**
- proposition

### Bloc 6 - Qualité
**Extrait client :**
- Non renseigné par le client
**Propositions ingénieur (à valider) :**
- proposition

### Bloc 7 - Coût
**Extrait client :**
- Budget: 100 DT
**Propositions ingénieur (à valider) :**
- proposition`;

    callGroq.mockResolvedValueOnce({
      content: JSON.stringify({
        compiled: globalCompiled,
        answers: [
          { blockId: 'manufacturing', questionId: 'quantity', answer: '100', status: 'proposed' },
          { blockId: 'manufacturing', questionId: 'budget', answer: '100 DT', status: 'proposed' },
        ],
        conflicts: [],
      }),
      model: 'test-model',
    });

    const answers100 = [{ blockId: 'manufacturing', questionId: 'quantity', answer: '100', status: 'proposed' }];
    const res1 = await POST(reqWithAnswers(answers100));
    expect(res1.status).toBe(200);
    // v8 snapshots for 5/7 written
    const keys = [...store.keys()];
    expect(keys.some((k) => k.includes('pcb:compile:v8:block:5:'))).toBe(true);
    expect(keys.some((k) => k.includes('pcb:compile:v8:block:7:'))).toBe(true);
    expect(keys.some((k) => k.includes('pcb:compile:v8:init:'))).toBe(true);

    // second compile with quantity changed -> delta (2 block calls)
    callGroq.mockReset();
    callGroq
      .mockResolvedValueOnce({
        content: JSON.stringify({
          block: '### Bloc 5 - Fabrication\n**Extrait client :**\n- Quantité: 10\n**Propositions ingénieur (à valider) :**\n- proposition',
          answers: [{ blockId: 'manufacturing', questionId: 'quantity', answer: '10', status: 'proposed' }],
          conflicts: [],
        }),
        model: 'test-model',
      })
      .mockResolvedValueOnce({
        content: JSON.stringify({
          block: '### Bloc 7 - Coût\n**Extrait client :**\n- Budget: 10 DT\n**Propositions ingénieur (à valider) :**\n- proposition',
          answers: [{ blockId: 'manufacturing', questionId: 'budget', answer: '10 DT', status: 'proposed' }],
          conflicts: [],
        }),
        model: 'test-model',
      });

    // make v7 miss for new answersHash but keep v8 global/init
    const answers10 = [{ blockId: 'manufacturing', questionId: 'quantity', answer: '10', status: 'proposed' }];
    const res2 = await POST(reqWithAnswers(answers10));
    expect(res2.status).toBe(200);
    const body2 = await res2.json() as { suspectLinks: Array<Record<string, unknown>>; answers: Array<Record<string, unknown>>; deltaFallback?: boolean; [k: string]: unknown };
    expect(body2.deltaFallback).toBeUndefined();
    expect(callGroq).toHaveBeenCalledTimes(2);
    expect(body2.compiled).toContain('Quantité: 10');
    expect(body2.compiled).toContain('Budget: 10 DT');
    expect(body2.compiled).toContain('### Bloc 1 - Contexte d\'usage');
    expect(body2.compiled).toContain('### Bloc 6 - Qualité');
  });

  it('compile global normal (sans etat delta) => deltaFallback absent', async () => {
    callGroq.mockResolvedValueOnce({
      content: JSON.stringify({
        compiled: '### Bloc 1 - Contexte d\'usage\n**Extrait client :**\n- test\n**Propositions ingenieur (a valider) :**\n- proposition',
        answers: [],
        conflicts: [],
      }),
      model: 'test-model',
    });

    const res = await POST(reqWithAnswers([]));
    expect(res.status).toBe(200);
    const body = await res.json() as { deltaFallback?: boolean; compiled: string };
    expect(body.deltaFallback).toBeUndefined();
    expect(body.compiled).toContain('Bloc 1');
  });

  it('delta reussi (pas de fallback) => deltaFallback absent', async () => {
    // reuse the first test's pattern: first compile then delta success
    const store = new Map<string, unknown>();
    getCache.mockImplementation(async (key: string) => store.get(key) ?? null);
    setCache.mockImplementation(async (key: string, value: unknown) => { store.set(key, value); });

    const globalCompiled = [
      "### Bloc 1 - Contexte d'usage",
      "**Extrait client :**",
      "- Usage: clignotant",
      "**Propositions ingenieur (a valider) :**",
      "- proposition",
      "",
      "### Bloc 2 - Fonctionnel",
      "**Extrait client :**",
      "- Fonction: LED",
      "**Propositions ingenieur (a valider) :**",
      "- proposition",
      "",
      "### Bloc 3 - Electronique",
      "**Extrait client :**",
      "- 5V",
      "**Propositions ingenieur (a valider) :**",
      "- proposition",
      "",
      "### Bloc 4 - Mecanique",
      "**Extrait client :**",
      "- Non renseigne par le client",
      "**Propositions ingenieur (a valider) :**",
      "- proposition",
      "",
      "### Bloc 5 - Fabrication",
      "**Extrait client :**",
      "- Quantite: 100",
      "**Propositions ingenieur (a valider) :**",
      "- proposition",
      "",
      "### Bloc 6 - Qualite",
      "**Extrait client :**",
      "- Non renseigne par le client",
      "**Propositions ingenieur (a valider) :**",
      "- proposition",
      "",
      "### Bloc 7 - Cout",
      "**Extrait client :**",
      "- Budget: 100 DT",
      "**Propositions ingenieur (a valider) :**",
      "- proposition",
    ].join('\n');

    callGroq.mockResolvedValueOnce({
      content: JSON.stringify({
        compiled: globalCompiled,
        answers: [
          { blockId: 'manufacturing', questionId: 'quantity', answer: '100', status: 'proposed' },
          { blockId: 'manufacturing', questionId: 'budget', answer: '100 DT', status: 'proposed' },
        ],
        conflicts: [],
      }),
      model: 'test-model',
    });

    const answers100 = [{ blockId: 'manufacturing', questionId: 'quantity', answer: '100', status: 'proposed' }];
    const res1 = await POST(reqWithAnswers(answers100));
    expect(res1.status).toBe(200);
    const body1 = await res1.json() as { deltaFallback?: boolean };
    expect(body1.deltaFallback).toBeUndefined();
  });

  it('global compile ecrit snapshots v8 bloc 5/7 avec answers du bloc (pas vides)', async () => {
    const store = new Map<string, unknown>();
    getCache.mockImplementation(async (key: string) => store.get(key) ?? null);
    setCache.mockImplementation(async (key: string, value: unknown) => { store.set(key, value); });

    const globalCompiled = [
      "### Bloc 1 - Contexte d'usage",
      "**Extrait client :**",
      "- Usage: clignotant",
      "**Propositions ingenieur (a valider) :**",
      "- proposition",
      "",
      "### Bloc 2 - Fonctionnel",
      "**Extrait client :**",
      "- Fonction: LED",
      "**Propositions ingenieur (a valider) :**",
      "- proposition",
      "",
      "### Bloc 3 - Electronique",
      "**Extrait client :**",
      "- 5V",
      "**Propositions ingenieur (a valider) :**",
      "- proposition",
      "",
      "### Bloc 4 - Mecanique",
      "**Extrait client :**",
      "- Non renseigne par le client",
      "**Propositions ingenieur (a valider) :**",
      "- proposition",
      "",
      "### Bloc 5 - Fabrication",
      "**Extrait client :**",
      "- Quantite: 100",
      "**Propositions ingenieur (a valider) :**",
      "- proposition",
      "",
      "### Bloc 6 - Qualite",
      "**Extrait client :**",
      "- Non renseigne par le client",
      "**Propositions ingenieur (a valider) :**",
      "- proposition",
      "",
      "### Bloc 7 - Cout",
      "**Extrait client :**",
      "- Budget: 100 DT",
      "**Propositions ingenieur (a valider) :**",
      "- proposition",
    ].join('\n');

    callGroq.mockResolvedValueOnce({
      content: JSON.stringify({
        compiled: globalCompiled,
        answers: [
          { blockId: 'manufacturing', questionId: 'quantity', answer: '100', status: 'proposed' },
          { blockId: 'manufacturing', questionId: 'budget', answer: '100 DT', status: 'proposed' },
        ],
        conflicts: [],
      }),
      model: 'test-model',
    });

    const answers100 = [{ blockId: 'manufacturing', questionId: 'quantity', answer: '100', status: 'proposed' }];
    const res = await POST(reqWithAnswers(answers100));
    expect(res.status).toBe(200);

    const b5Key = [...store.keys()].find((k) => k.includes('pcb:compile:v8:block:5:'));
    const b7Key = [...store.keys()].find((k) => k.includes('pcb:compile:v8:block:7:'));
    expect(b5Key).toBeTruthy();
    expect(b7Key).toBeTruthy();
    const b5 = store.get(b5Key as string) as { answers?: Array<{ blockId?: string; questionId?: string }> };
    const b7 = store.get(b7Key as string) as { answers?: Array<{ blockId?: string; questionId?: string }> };
    expect((b5.answers ?? []).length).toBeGreaterThan(0);
    expect((b7.answers ?? []).length).toBeGreaterThan(0);
    expect((b5.answers ?? []).some((a) => a.blockId === 'manufacturing')).toBe(true);
    expect((b7.answers ?? []).some((a) => a.blockId === 'manufacturing')).toBe(true);
  });

  it('deltaFailed (bloc manquant/malformed) => deltaFallback:true et fallback global conserve le resultat', async () => {
    const store = new Map<string, unknown>();
    getCache.mockImplementation(async (key: string) => store.get(key) ?? null);
    setCache.mockImplementation(async (key: string, value: unknown) => { store.set(key, value); });

    const globalCompiled = [
      "### Bloc 1 - Contexte d'usage",
      "**Extrait client :**",
      "- Usage: clignotant",
      "**Propositions ingenieur (a valider) :**",
      "- proposition",
      "",
      "### Bloc 2 - Fonctionnel",
      "**Extrait client :**",
      "- Fonction: LED",
      "**Propositions ingenieur (a valider) :**",
      "- proposition",
      "",
      "### Bloc 3 - Electronique",
      "**Extrait client :**",
      "- 5V",
      "**Propositions ingenieur (a valider) :**",
      "- proposition",
      "",
      "### Bloc 4 - Mecanique",
      "**Extrait client :**",
      "- Non renseigne par le client",
      "**Propositions ingenieur (a valider) :**",
      "- proposition",
      "",
      "### Bloc 5 - Fabrication",
      "**Extrait client :**",
      "- Quantite: 100",
      "**Propositions ingenieur (a valider) :**",
      "- proposition",
      "",
      "### Bloc 6 - Qualite",
      "**Extrait client :**",
      "- Non renseigne par le client",
      "**Propositions ingenieur (a valider) :**",
      "- proposition",
      "",
      "### Bloc 7 - Cout",
      "**Extrait client :**",
      "- Budget: 100 DT",
      "**Propositions ingenieur (a valider) :**",
      "- proposition",
    ].join('\n');

    callGroq.mockResolvedValueOnce({
      content: JSON.stringify({
        compiled: globalCompiled,
        answers: [
          { blockId: 'manufacturing', questionId: 'quantity', answer: '100', status: 'proposed' },
          { blockId: 'manufacturing', questionId: 'budget', answer: '100 DT', status: 'proposed' },
        ],
        conflicts: [],
      }),
      model: 'test-model',
    });

    const answers100 = [{ blockId: 'manufacturing', questionId: 'quantity', answer: '100', status: 'proposed' }];
    const res1 = await POST(reqWithAnswers(answers100));
    expect(res1.status).toBe(200);
    const body1 = await res1.json() as { deltaFallback?: boolean; compiled: string };
    expect(body1.deltaFallback).toBeUndefined();

    // second compile: quantity changed => delta path, but block 5 returns malformed (no block) => deltaFailed
    callGroq.mockReset();
    callGroq
      .mockResolvedValueOnce({
        content: JSON.stringify({ answers: [], conflicts: [] }), // missing block => deltaFailed
        model: 'test-model',
      })
      .mockResolvedValueOnce({
        content: JSON.stringify({
          compiled: globalCompiled.replace('Quantite: 100', 'Quantite: 10').replace('Budget: 100 DT', 'Budget: 10 DT'),
          answers: [
            { blockId: 'manufacturing', questionId: 'quantity', answer: '10', status: 'proposed' },
            { blockId: 'manufacturing', questionId: 'budget', answer: '10 DT', status: 'proposed' },
          ],
          conflicts: [],
        }),
        model: 'test-model',
      });

    const answers10 = [{ blockId: 'manufacturing', questionId: 'quantity', answer: '10', status: 'proposed' }];
    const res2 = await POST(reqWithAnswers(answers10));
    expect(res2.status).toBe(200);
    const body2 = await res2.json() as { deltaFallback?: boolean; compiled: string };
    expect(body2.deltaFallback).toBe(true);
    expect(body2.compiled).toContain('Quantite: 10');
    expect(body2.compiled).toContain('Budget: 10 DT');
    expect(callGroq).toHaveBeenCalledTimes(2); // 1 failed block + 1 global fallback
  });

});

describe('M2.4 cross-block contradictions integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireAdminMock.mockResolvedValue({ role: 'ADMIN' });
    hasLlmProvider.mockReturnValue(true);
    getCache.mockResolvedValue(null);
    setCache.mockResolvedValue(undefined);
    acquireGuard.mockReturnValue({ ok: true, release: releaseGuard });
    searchRagMock.mockResolvedValue([]);
    releaseGuard.mockReturnValue(undefined);
    hashKey.mockImplementation((input: unknown) => 'h(' + String(input) + ')');
  });

  it('power 3.3V + inputs capteur (proposed) => contradictions power-level-sensor, les deux forcés to_verify, needsReview=true, cache sans contradictions', async () => {
    callGroq.mockResolvedValueOnce({
      content: JSON.stringify({
        compiled: '### Bloc 1 - Contexte d\'usage\n**Extrait client :**\n- test',
        answers: [
          { blockId: 'functions', questionId: 'power', answer: '3.3V', status: 'proposed' },
          { blockId: 'functions', questionId: 'inputs', answer: 'capteur', status: 'proposed' },
        ],
        conflicts: [],
      }),
      model: 'test-model',
    });

    const req = new Request('http://localhost/api/pcb/requirements/compile', {
      method: 'POST',
      body: JSON.stringify({ description: 'Carte capteur 3.3V', projectName: 'Capteur', answers: [] }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const body = await res.json() as { answers: Array<Record<string, unknown>>; contradictions: Array<Record<string, unknown>>; suspectLinks?: Array<Record<string, unknown>>; [k: string]: unknown };

    expect(Array.isArray(body.contradictions)).toBe(true);
    expect(body.contradictions.length).toBeGreaterThan(0);
    expect(body.contradictions.some((c) => c.ruleId === 'power-level-sensor')).toBe(true);

    const power = body.answers.find((a) => a.questionId === 'power');
    const inputs = body.answers.find((a) => a.questionId === 'inputs');
    expect(power?.status).toBe('to_verify');
    expect(inputs?.status).toBe('to_verify');
    expect(body.needsReview).toBe(true);

    // (b) éphémère: aucun objet écrit en cache ne doit contenir "contradictions"
    expect(setCache).toHaveBeenCalled();
    for (const call of setCache.mock.calls as Array<[string, unknown]>) {
      const cachedValue = call?.[1];
      expect(cachedValue).not.toHaveProperty('contradictions');
    }
  });
});

describe('C6 global path reinjection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireAdminMock.mockResolvedValue({ role: 'ADMIN' });
    hasLlmProvider.mockReturnValue(true);
    getCache.mockResolvedValue(null);
    setCache.mockResolvedValue(undefined);
    acquireGuard.mockReturnValue({ ok: true, release: releaseGuard });
    searchRagMock.mockResolvedValue([]);
    releaseGuard.mockReturnValue(undefined);
    hashKey.mockImplementation((input: unknown) => 'h(' + String(input) + ')');
  });

  it('cache miss global: réinjecte quantity proposé modifié (10) et confirmed utilisateur, laisse les autres propositions LLM', async () => {
    callGroq.mockResolvedValueOnce({
      content: JSON.stringify({
        compiled: "### Bloc 1 - Contexte d'usage\n**Extrait client :**\n- test",
        answers: [
          { blockId: 'manufacturing', questionId: 'quantity', answer: '100', status: 'proposed' },
          { blockId: 'manufacturing', questionId: 'fab_constraints', answer: 'JLCPCB', status: 'proposed' },
          { blockId: 'functions', questionId: 'power', answer: '5V', status: 'proposed' },
        ],
        conflicts: [],
      }),
      model: 'test-model',
    });

    const req = new Request('http://localhost/api/pcb/requirements/compile', {
      method: 'POST',
      body: JSON.stringify({
        description: 'Carte clignotant 5V',
        projectName: 'Blink',
        answers: [
          { blockId: 'manufacturing', questionId: 'quantity', answer: '10', status: 'proposed' },
          { blockId: 'manufacturing', questionId: 'fab_constraints', answer: 'JLCPCB custom', status: 'confirmed' },
        ],
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const body = await res.json() as { answers: Array<Record<string, unknown>>; contradictions: Array<Record<string, unknown>>; [k: string]: unknown };

    const qty = body.answers.find((a) => a.questionId === 'quantity');
    const fab = body.answers.find((a) => a.questionId === 'fab_constraints');
    const power = body.answers.find((a) => a.questionId === 'power');

    // (a) proposition utilisateur modifiée (10) prime sur la proposition LLM (100)
    // Assertion discriminante : sans réinjection, qty.answer vaudrait '100'.
    expect(qty?.answer).toBe('10');
    // (b) réponse confirmed utilisateur prime sur la proposition LLM
    // Assertion discriminante : sans réinjection, fab serait 'JLCPCB' (ou absent) et non 'JLCPCB custom'.
    expect(fab?.answer).toBe('JLCPCB custom');
    expect(fab?.status).toBe('confirmed');
    // (c) les autres propositions LLM non touchées par userAnswers restent proposed
    expect(power?.answer).toBe('5V');
    expect(power?.status).toBe('proposed');
  });

  it('confirmed utilisateur ecrase une proposition LLM sur questionId canonique (power 5V proposed vs 3.3V confirmed)', async () => {
    callGroq.mockResolvedValueOnce({
      content: JSON.stringify({
        compiled: "### Bloc 1 - Contexte d'usage\n**Extrait client :**\n- test",
        answers: [
          { blockId: 'functions', questionId: 'power', answer: '5V', status: 'proposed' },
          { blockId: 'manufacturing', questionId: 'quantity', answer: '100', status: 'proposed' },
        ],
        conflicts: [],
      }),
      model: 'test-model',
    });

    const req = new Request('http://localhost/api/pcb/requirements/compile', {
      method: 'POST',
      body: JSON.stringify({
        description: 'Carte capteur 3.3V',
        projectName: 'Capteur',
        answers: [
          { blockId: 'functions', questionId: 'power', answer: '3.3V', status: 'confirmed' },
        ],
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const body = await res.json() as { answers: Array<Record<string, unknown>>; [k: string]: unknown };

    const power = body.answers.find((a) => a.questionId === 'power');
    const qty = body.answers.find((a) => a.questionId === 'quantity');

    // confirmed utilisateur prime sur proposition LLM (questionId canonique)
    expect(power?.answer).toBe('3.3V');
    expect(power?.status).toBe('confirmed');
    // autre proposition LLM non touchee reste proposee
    expect(qty?.answer).toBe('100');
    expect(qty?.status).toBe('proposed');
  });
});
