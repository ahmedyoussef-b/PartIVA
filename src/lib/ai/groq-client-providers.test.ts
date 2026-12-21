import { afterEach, describe, expect, it, vi } from 'vitest';

import { buildProviders } from './groq-client';

const ALL_PROVIDER_KEYS = [
  'GROQ_API_KEY',
  'CEREBRAS_API_KEY',
  'TOGETHER_API_KEY',
  'DEEPINFRA_API_KEY',
  'MISTRAL_API_KEY',
  'SAMBANOVA_API_KEY',
  'OPENROUTER_API_KEY',
  'GOOGLE_GENAI_API_KEY',
  'GEMINI_API_KEY',
  'OPENAI_API_KEY',
  'CLOUDFLARE_API_TOKEN',
  'CLOUDFLARE_ACCOUNT_ID',
  'PARTIVA_MGF_PROVIDERS',
] as const;

function stubBaselineEmpty() {
  for (const key of ALL_PROVIDER_KEYS) {
    vi.stubEnv(key, '');
  }
}

function stubConfiguredProviders() {
  stubBaselineEmpty();
  vi.stubEnv('GROQ_API_KEY', 'test-key');
  vi.stubEnv('GOOGLE_GENAI_API_KEY', 'test-key');
  vi.stubEnv('CLOUDFLARE_API_TOKEN', 'token-test');
  vi.stubEnv('CLOUDFLARE_ACCOUNT_ID', 'acct-test');
  vi.stubEnv('TOGETHER_API_KEY', 'test-key');
  vi.stubEnv('DEEPINFRA_API_KEY', 'test-key');
  vi.stubEnv('MISTRAL_API_KEY', 'test-key');
  vi.stubEnv('SAMBANOVA_API_KEY', 'test-key');
}

describe('buildProviders PARTIVA_MGF_PROVIDERS allowlist', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('sans PARTIVA_MGF_PROVIDERS retourne tous les providers configurés', () => {
    stubConfiguredProviders();
    // Simuler absence: variable non définie (vide puis suppression).
    delete process.env.PARTIVA_MGF_PROVIDERS;

    const names = buildProviders().map((p) => p.name);

    expect(names).toEqual([
      'groq',
      'together',
      'deepinfra',
      'mistral',
      'sambanova',
      'google',
      'cloudflare',
    ]);
    expect(names.length).toBeGreaterThanOrEqual(7);
  });

  it('avec PARTIVA_MGF_PROVIDERS=groq,gemini retourne uniquement groq et gemini', () => {
    stubConfiguredProviders();
    // gemini n'est ajouté que si GEMINI_API_KEY est différente de GOOGLE_GENAI_API_KEY
    vi.stubEnv('GEMINI_API_KEY', 'test-key-gemini');
    vi.stubEnv('PARTIVA_MGF_PROVIDERS', 'groq,gemini');

    const names = buildProviders().map((p) => p.name);

    expect(names).toEqual(['groq', 'gemini']);
  });

  it('avec PARTIVA_MGF_PROVIDERS=groq,unknown ignore unknown sans invention', () => {
    stubConfiguredProviders();
    vi.stubEnv('PARTIVA_MGF_PROVIDERS', 'groq,unknown');

    const names = buildProviders().map((p) => p.name);

    expect(names).toEqual(['groq']);
  });

  it('avec PARTIVA_MGF_PROVIDERS vide garde le comportement inchangé', () => {
    stubConfiguredProviders();
    vi.stubEnv('PARTIVA_MGF_PROVIDERS', '');

    const names = buildProviders().map((p) => p.name);

    expect(names).toEqual([
      'groq',
      'together',
      'deepinfra',
      'mistral',
      'sambanova',
      'google',
      'cloudflare',
    ]);
  });

  it('normalise trim et casse de PARTIVA_MGF_PROVIDERS', () => {
    stubConfiguredProviders();
    vi.stubEnv('GEMINI_API_KEY', 'test-key-gemini');
    vi.stubEnv('PARTIVA_MGF_PROVIDERS', '  GROQ , Gemini  ');

    const names = buildProviders().map((p) => p.name);

    expect(names).toEqual(['groq', 'gemini']);
  });
});
