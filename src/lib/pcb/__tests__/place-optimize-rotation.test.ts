import { afterEach, describe, expect, it } from 'vitest';
import { callLlmWithRotation, resetRotationCooldown } from '@/lib/ai/groq-client';
import type { GroqMessage } from '@/lib/ai/types';

const MESSAGES: GroqMessage[] = [{ role: 'user', content: 'x' }];

afterEach(() => resetRotationCooldown());

describe('callLlmWithRotation', () => {
  it('1. 429 sur groq -> bascule sur gemini', async () => {
    const calls: string[] = [];
    const fake = async (_m: GroqMessage[], _k?: string, o?: { provider?: string }) => {
      calls.push(String(o?.provider));
      if (o?.provider === 'groq') throw new Error('LLM groq: 429 Too Many Requests');
      return { content: 'OK', model: 'm', provider: String(o?.provider) };
    };

    const result = await callLlmWithRotation(
      MESSAGES,
      { providers: ['groq', 'gemini', 'cloudflare'] },
      fake,
    );
    expect(result.provider).toBe('gemini');
    expect(calls).toEqual(['groq', 'gemini']);
  });

  it('2. provider en cooldown -> non retente au 2e appel', async () => {
    const calls: string[] = [];
    const fake = async (_m: GroqMessage[], _k?: string, o?: { provider?: string }) => {
      calls.push(String(o?.provider));
      if (o?.provider === 'groq') throw new Error('LLM groq: 429 rate limit');
      return { content: 'OK', model: 'm', provider: String(o?.provider) };
    };

    await callLlmWithRotation(MESSAGES, { providers: ['groq', 'gemini'] }, fake);
    await callLlmWithRotation(MESSAGES, { providers: ['groq', 'gemini'] }, fake);
    expect(calls).toEqual(['groq', 'gemini', 'gemini']);
  });

  it('3. tous les providers en echec -> throw explicite', async () => {
    const fake = async () => {
      throw new Error('boom');
    };
    await expect(
      callLlmWithRotation(MESSAGES, { providers: ['groq', 'gemini'] }, fake),
    ).rejects.toThrow(/Tous les providers/);
  });
});
