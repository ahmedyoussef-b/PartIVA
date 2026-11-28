import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth-admin';
import { listProviderNames } from '@/lib/ai/groq-client';
import { AllLlmBudgetsExceededError, getProvidersHealth } from '@/lib/utils/llm-budget';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Santé des budgets LLM par fournisseur (aucune clé ni token secret renvoyé). */
export async function GET() {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }

  const names = listProviderNames();
  const providers = await getProvidersHealth(names);
  const allExhausted = names.length > 0 && providers.every((p) => p.exhausted);
  return NextResponse.json(
    {
      providers,
      allExhausted,
      message: allExhausted ? new AllLlmBudgetsExceededError(names).message : null,
    },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } },
  );
}
