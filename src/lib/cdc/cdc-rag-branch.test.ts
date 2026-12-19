import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { searchRag } from '@/lib/rag/store';

describe('CDC-2 - Branchement RAG M1/M2', () => {
  it('M1 analyze/route.ts importe et appelle searchRag(rag_cdc)', () => {
    const p = path.join(process.cwd(), 'src/app/api/pcb/analyze/route.ts');
    const s = readFileSync(p, 'utf8');
    expect(s).toContain("import { searchRag } from '@/lib/rag/store'");
    expect(s).toContain("searchRag('rag_cdc'");
    expect(s).toContain('RAG M1');
    expect(s).toContain('ragCdcHits');
  });

  it('M2 requirements/compile/route.ts importe et appelle searchRag(rag_spec)', () => {
    const p = path.join(process.cwd(), 'src/app/api/pcb/requirements/compile/route.ts');
    const s = readFileSync(p, 'utf8');
    expect(s).toContain("import { searchRag } from '@/lib/rag/store'");
    expect(s).toContain("searchRag('rag_spec'");
    expect(s).toContain('RAG M2');
  });

  it('M3/M4 non dupliqués (fichiers existants toujours branchés, pas modifiés par CDC-2)', () => {
    const nets = readFileSync(path.join(process.cwd(), 'src/app/api/pcb/flux/generate-nets/route.ts'), 'utf8');
    const design = readFileSync(path.join(process.cwd(), 'src/lib/pcb/design/design-engine.ts'), 'utf8');
    expect(nets).toContain("searchRag('rag_spec'");
    expect(design).toContain("searchRag('rag_spec'");
  });

  it('searchRag rag_cdc retourne des hits (preuve runtime locale)', async () => {
    const hits = await searchRag('rag_cdc', 'exigences carte electronique PCB alimentation', 5);
    expect(hits.length).toBeGreaterThan(0);
    expect(String(((hits[0] as Record<string, unknown>).chunk as Record<string, unknown> | undefined)?.content ?? '').length).toBeGreaterThan(20);
  });

  it('searchRag rag_spec retourne des hits (preuve runtime locale)', async () => {
    const hits = await searchRag('rag_spec', 'specification PCB dimensions composants tension alimentation', 5);
    expect(hits.length).toBeGreaterThan(0);
    expect(String(((hits[0] as Record<string, unknown>).chunk as Record<string, unknown> | undefined)?.content ?? '').length).toBeGreaterThan(20);
  });
});
