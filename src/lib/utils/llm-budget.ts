// Coupe-circuit budgétaire LLM par fournisseur et par jour UTC.
// Compteurs persistants (L2 Prisma) avec repli mémoire L1 : si un fournisseur
// épuise son budget, le routeur passe au suivant ; si tous sont épuisés, on
// remonte une erreur explicite.

const DB_TIMEOUT_MS = 800;
const SYNC_INTERVAL_MS = 10_000;

export const DEFAULT_DAILY_TOKEN_BUDGET = 200_000;

export const DEFAULT_PROVIDER_BUDGETS: Record<string, number> = {
  groq: 200_000,
  cerebras: 1_000_000,
  google: 1_000_000, // Gemini
  gemini: 1_000_000,
};

export class LlmBudgetExceededError extends Error {
  constructor(
    readonly limit: number,
    readonly provider: string,
  ) {
    super(`Budget LLM journalier atteint pour ${provider} (${limit} tokens)`);
    this.name = 'LlmBudgetExceededError';
  }
}

export class AllLlmBudgetsExceededError extends Error {
  constructor(readonly providers: string[]) {
    super(
      'Tous les budgets LLM sont épuisés. Veuillez réessayer demain ou contacter l’administrateur.',
    );
    this.name = 'AllLlmBudgetsExceededError';
  }
}

export interface ProviderBudgetHealth {
  provider: string;
  used: number;
  budget: number;
  ok: boolean;
  exhausted: boolean;
}

function utcDay(): string {
  return new Date().toISOString().slice(0, 10);
}

function key(provider: string): string {
  return `${utcDay()}:${provider}`;
}

const memoryTokens = new Map<string, number>();
const lastSync = new Map<string, number>();

export function getProviderBudget(provider: string): number {
  const normalized = provider.trim().toLowerCase() || 'global';
  const envKey =
    normalized === 'google' || normalized === 'gemini'
      ? 'LLM_GEMINI_DAILY_TOKEN_BUDGET'
      : `LLM_${normalized.toUpperCase()}_DAILY_TOKEN_BUDGET`;
  const raw = Number(
    process.env[envKey] ??
      DEFAULT_PROVIDER_BUDGETS[normalized] ??
      process.env.LLM_DAILY_TOKEN_BUDGET ??
      DEFAULT_DAILY_TOKEN_BUDGET,
  );
  return Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_DAILY_TOKEN_BUDGET;
}

/** Compatibilité : budget par défaut (utilisé hors routeur multi-providers). */
export function getDailyBudget(provider = 'global'): number {
  return getProviderBudget(provider);
}

function withDbTimeout<T>(promise: Promise<T>, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(fallback), DB_TIMEOUT_MS);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        clearTimeout(timer);
        resolve(fallback);
      },
    );
  });
}

async function readDbTokens(provider: string): Promise<number | null> {
  try {
    const { prisma } = await import('@/lib/prisma');
    const row = await withDbTimeout(
      prisma.llmDailyUsage.findUnique({ where: { day_provider: { day: utcDay(), provider } } }),
      null,
    );
    return row ? row.tokens : 0;
  } catch {
    return null;
  }
}

export async function getDailyTokens(provider = 'global'): Promise<number> {
  const k = key(provider);
  if (Date.now() - (lastSync.get(k) ?? 0) < SYNC_INTERVAL_MS) {
    const cached = memoryTokens.get(k) ?? 0;
    console.info('[LLM:budget:read]', { provider, used: cached, source: 'memory' });
    return cached;
  }

  const db = await readDbTokens(provider);
  if (db !== null) memoryTokens.set(k, db);
  lastSync.set(k, Date.now());
  const used = memoryTokens.get(k) ?? 0;
  console.info('[LLM:budget:read]', {
    provider,
    used,
    source: db !== null ? 'db' : 'memory-stale',
  });
  return used;
}

export function addDailyTokens(tokens: number, provider = 'global'): void {
  if (!Number.isFinite(tokens) || tokens <= 0) return;
  const k = key(provider);
  memoryTokens.set(k, (memoryTokens.get(k) ?? 0) + tokens);
  lastSync.set(k, Date.now());

  // Écriture DB en arrière-plan : ne bloque jamais l'appel LLM.
  void (async () => {
    try {
      const { prisma } = await import('@/lib/prisma');
      const day = utcDay();
      await withDbTimeout(
        prisma.llmDailyUsage.upsert({
          where: { day_provider: { day, provider } },
          create: { day, provider, tokens },
          update: { tokens: { increment: tokens } },
        }),
        undefined,
      );
    } catch {
      // best-effort : le compteur mémoire protège l'instance courante
    }
  })();
}

export async function assertDailyBudget(provider = 'global'): Promise<void> {
  const budget = getProviderBudget(provider);
  if (budget <= 0) return;
  const used = await getDailyTokens(provider);
  if (used >= budget) {
    console.warn('[LLM:budget] Fournisseur épuisé', { provider, used, budget });
    throw new LlmBudgetExceededError(budget, provider);
  }
}

/** Santé affichée dans l'UI : un fournisseur non configuré est absent de la liste. */
export async function getProvidersHealth(providers: string[]): Promise<ProviderBudgetHealth[]> {
  return Promise.all(
    providers.map(async (provider) => {
      const used = await getDailyTokens(provider);
      const budget = getProviderBudget(provider);
      return {
        provider,
        used,
        budget,
        ok: used < budget,
        exhausted: used >= budget,
      };
    }),
  );
}
