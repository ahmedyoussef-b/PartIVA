import { describe, expect, it } from 'vitest';
import { parseArgs, run } from '../../../scripts/rag/pont-run';

describe('RAG-PONT-LOT3 CLI pont-run', () => {
  it('parseArgs --dryRun par dÃ©faut et options', () => {
    const a = parseArgs(['--projectId=cmxcgfelq00002ofc4sty18if', '--dryRun', '--limit=2', '--roots=rag_data']);
    expect(a.projectId).toBe('cmxcgfelq00002ofc4sty18if');
    expect(a.dryRun).toBe(true);
    expect(a.enableDb).toBe(false);
    expect(a.limit).toBe(2);
    expect(a.roots).toEqual(['rag_data']);
  });

  it('erreur si projectId absent', async () => {
    await expect(run(['--dryRun'])).rejects.toThrow('projectId_required');
  });

  it('CLI dryRun: exÃ©cute le pipeline sans Ã©criture DB', async () => {
    const { summary, out } = await run(['--projectId=cmxcgfelq00002ofc4sty18if', '--dryRun', '--roots=src/lib/rag/fixtures/electrical', '--limit=3']);
    expect(summary.projectId).toBe('cmxcgfelq00002ofc4sty18if');
    expect(summary.dryRun).toBe(true);
    expect(summary.enableDb).toBe(false);
    expect(summary.collected).toBe(3);
    expect(summary.dbIndexed).toBe(0);
    expect(out.noNetwork).toBe(true);
    expect(out.cli).toBe('scripts/rag/pont-run.ts');
  });

  it('CLI enableDb (sqlite local disponible): upsert DB local', async () => {
    // Local dev DB only. Upsert is additive/idempotent by indexer logic.
    const { summary } = await run(['--projectId=cmxcgfelq00002ofc4sty18if', '--enableDb', '--roots=src/lib/rag/fixtures/electrical', '--limit=2']);
    expect(summary.projectId).toBe('cmxcgfelq00002ofc4sty18if');
    expect(summary.dryRun).toBe(false);
    expect(summary.enableDb).toBe(true);
    expect(summary.collected).toBe(2);
    expect(summary.dbIndexed).toBeGreaterThan(0);
  });
});

