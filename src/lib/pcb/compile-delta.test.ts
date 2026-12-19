import { describe, expect, it } from 'vitest';
import { impactedBlocksForChangedAnswers } from './answer-block-impact';
import { blockCacheKey, extractBlocks, spliceBlock } from './compile-delta';
import type { RequirementAnswer } from './types';

const SAMPLE = `### Bloc 1 - Contexte d'usage
**Extrait client :**
- Usage: test

### Bloc 5 - Fabrication
**Extrait client :**
- Quantité: 100

### Bloc 7 - Coût
**Extrait client :**
- Budget: 10 DT`;

describe('M2.2 compile-delta', () => {
  it('spliceBlock remplace N sans toucher aux autres', () => {
    const out = spliceBlock(SAMPLE, 5, '### Bloc 5 - Fabrication\n**Extrait client :**\n- Quantité: 10');
    expect(out).toContain('### Bloc 1 - Contexte d\'usage');
    expect(out).toContain('- Quantité: 10');
    expect(out).toContain('### Bloc 7 - Coût');
    expect(out).not.toContain('- Quantité: 100');
  });

  it('spliceBlock ajoute en fin si bloc absent', () => {
    const base = '### Bloc 1 - Contexte d\'usage\n**Extrait client :**\n- Usage: test';
    const out = spliceBlock(base, 7, '### Bloc 7 - Coût\n**Extrait client :**\n- Budget: 5 DT');
    expect(out).toContain('### Bloc 1 - Contexte d\'usage');
    expect(out.trimEnd().endsWith('- Budget: 5 DT')).toBe(true);
  });

  it('impactedBlocksForChangedAnswers: quantity change => [5,7], inchangé => [], prev vide => []', () => {
    const prev: RequirementAnswer[] = [{ blockId: 'manufacturing', questionId: 'quantity', answer: '100', status: 'proposed' }];
    const next: RequirementAnswer[] = [{ blockId: 'manufacturing', questionId: 'quantity', answer: '10', status: 'proposed' }];
    const same: RequirementAnswer[] = [{ blockId: 'manufacturing', questionId: 'quantity', answer: '100', status: 'proposed' }];
    expect(impactedBlocksForChangedAnswers(prev, next)).toEqual([5, 7]);
    expect(impactedBlocksForChangedAnswers(prev, same)).toEqual([]);
    expect(impactedBlocksForChangedAnswers([], next)).toEqual([]);
  });

  it('blockCacheKey déterministe et sensible aux answers du bloc', () => {
    const a: RequirementAnswer[] = [{ blockId: 'manufacturing', questionId: 'quantity', answer: '10', status: 'proposed' }];
    const b: RequirementAnswer[] = [{ blockId: 'manufacturing', questionId: 'quantity', answer: '100', status: 'proposed' }];
    const k1 = blockCacheKey('P', 'desc', 5, a);
    const k2 = blockCacheKey('P', 'desc', 5, a);
    const k3 = blockCacheKey('P', 'desc', 5, b);
    expect(k1).toBe(k2);
    expect(k1).not.toBe(k3);
    expect(k1).toContain('pcb:compile:v8:block:5:');
  });

  it('extractBlocks retourne les blocs et conserve les délimiteurs', () => {
    const map = extractBlocks(SAMPLE);
    expect([...map.keys()].sort((x, y) => x - y)).toEqual([1, 5, 7]);
    expect(map.get(5)).toContain('### Bloc 5 - Fabrication');
    expect(map.get(7)).toContain('### Bloc 7 - Coût');
  });
});
