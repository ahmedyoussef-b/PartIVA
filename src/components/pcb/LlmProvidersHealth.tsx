'use client';

import { useEffect, useState } from 'react';

interface ProviderHealth {
  provider: string;
  used: number;
  budget: number;
  ok: boolean;
  exhausted: boolean;
}

const LABELS: Record<string, string> = {
  groq: 'Groq',
  google: 'Gemini',
  gemini: 'Gemini',
  cerebras: 'Cerebras',
  together: 'Together',
  deepinfra: 'DeepInfra',
  mistral: 'Mistral',
  sambanova: 'SambaNova',
  openrouter: 'OpenRouter',
  openai: 'OpenAI',
};

function formatTokens(value: number): string {
  if (value >= 1_000_000) return `${Math.round(value / 100_000) / 10}M`;
  if (value >= 1_000) return `${Math.round(value / 1000)}K`;
  return String(value);
}

export function LlmProvidersHealth() {
  const [providers, setProviders] = useState<ProviderHealth[]>([]);
  const [allExhausted, setAllExhausted] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch('/api/ai/providers-health', { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as {
          providers: ProviderHealth[];
          allExhausted: boolean;
          message: string | null;
        };
        if (cancelled) return;
        setProviders(data.providers ?? []);
        setAllExhausted(data.allExhausted === true);
        setMessage(data.message ?? null);
      } catch {
        // Indicator best-effort : le flux PCB ne dépend pas de ce polling.
      }
    };
    void load();
    const timer = window.setInterval(() => void load(), 30_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  if (providers.length === 0) return null;

  const okCount = providers.filter((p) => !p.exhausted).length;
  const first = providers[0];

  return (
    <details className="mb-2 rounded border bg-white p-2 text-[11px] text-gray-700">
      <summary className="cursor-pointer select-none font-semibold">
        Fournisseurs LLM ({providers.length}) · {okCount}/{providers.length} OK
        {first ? ` · ${LABELS[first.provider] ?? first.provider}` : ''}
      </summary>
      <div className="mt-1 flex flex-wrap gap-1">
        {providers.map((p) => (
          <span
            key={p.provider}
            title={`${LABELS[p.provider] ?? p.provider} : ${p.used}/${p.budget} tokens aujourd’hui`}
            className={`rounded px-1.5 py-0.5 ${
              p.exhausted ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'
            }`}
          >
            {LABELS[p.provider] ?? p.provider} : {p.exhausted ? 'budget épuisé' : 'OK'} (
            {formatTokens(p.used)}/{formatTokens(p.budget)} tokens utilisés)
          </span>
        ))}
      </div>
      {allExhausted && (
        <p className="mt-1 rounded bg-red-50 p-1 text-red-700">
          {message ??
            'Tous les budgets LLM sont épuisés. Veuillez réessayer demain ou contacter l’administrateur.'}
        </p>
      )}
    </details>
  );
}
