import { beforeEach, describe, expect, it, vi } from 'vitest';

const storeMocks = vi.hoisted(() => ({
  findDuplicateRagDocument: vi.fn(),
  findDuplicateByHash: vi.fn(),
  findDuplicateByNormalizedTitleOverlap: vi.fn(),
}));

vi.mock('./store', async () => {
  const actual = await vi.importActual<typeof import('./store')>('./store');
  return {
    ...actual,
    findDuplicateRagDocument: storeMocks.findDuplicateRagDocument,
    findDuplicateByHash: storeMocks.findDuplicateByHash,
    findDuplicateByNormalizedTitleOverlap: storeMocks.findDuplicateByNormalizedTitleOverlap,
  };
});
vi.mock('./smart-chunk', () => ({
  chunkMarkdownSmart: vi.fn(() => [{ id: 'c1', content: 'x' }]),
}));
vi.mock('node:fs', async () => {
  const actual = await vi.importActual<typeof import('node:fs')>('node:fs');
  return {
    ...actual,
    promises: {
      ...actual.promises,
      mkdir: vi.fn(async () => undefined),
      writeFile: vi.fn(async () => undefined),
    },
  };
});

import { ingestRagDocument } from './ingest';
import { contentTokenOverlap } from './store';

describe('RAG dedupe titre+recouvrement (D-RAG-DOUBLON-TITRE)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    storeMocks.findDuplicateRagDocument.mockResolvedValue(null);
    storeMocks.findDuplicateByHash.mockResolvedValue(null);
    storeMocks.findDuplicateByNormalizedTitleOverlap.mockResolvedValue(null);
  });

  it('1) même titre normalisé + contenu très proche => duplicate_title_overlap', async () => {
    storeMocks.findDuplicateByNormalizedTitleOverlap.mockResolvedValue({
      id: 'rag_spec_board-spec_old',
      title: 'IPC Standards for PCB Design (IPC-2221)',
      collection: 'rag_spec',
      document_type: 'standard',
      source: 'local',
      normalized_path: 'rag_data/rag_spec/standard/old.md',
      version: '1.0',
      tags: [],
      updated_at: '2026-01-01',
      status: 'active',
    });

    const res = await ingestRagDocument({
      collection: 'rag_spec',
      document_type: 'standard',
      title: 'IPC Standards for PCB Design (IPC-2221)',
      content:
        'A'.repeat(30) + ' contenu très proche du document IPC 2221 sur clearance et isolation.',
      dedupe: 'skip',
    });

    expect(res.duplicate).toBe(true);
    expect(res.reason).toBe('duplicate_title_overlap');
    expect(storeMocks.findDuplicateByNormalizedTitleOverlap).toHaveBeenCalledOnce();
  });

  it('2) même titre normalisé + contenu clairement différent => pas duplicate (overlap bas)', async () => {
    const a =
      'IPC Standards for PCB Design IPC 2221 clearance creepage isolation spacing rules for pcb layout and fabrication class 2';
    const b =
      'Recette de cuisine pour tarte aux pommes avec pate brisee sucre cannelle four 180 degres et cuisson lente';
    expect(contentTokenOverlap(a, b)).toBeLessThan(0.2);

    storeMocks.findDuplicateByNormalizedTitleOverlap.mockResolvedValue(null);
    const res = await ingestRagDocument({
      collection: 'rag_spec',
      document_type: 'standard',
      title: 'IPC Standards for PCB Design (IPC-2221)',
      content: a,
      dedupe: 'skip',
    });
    expect(res.duplicate).not.toBe(true);
    expect(res.reason).not.toBe('duplicate_title_overlap');
  });

  it('3) non-régression duplicate_hash / duplicate_meta', async () => {
    storeMocks.findDuplicateRagDocument.mockResolvedValueOnce({
      id: 'existing-meta',
      title: 'Doc',
      collection: 'rag_spec',
      document_type: 'standard',
      source: 's',
      normalized_path: 'x.md',
      version: '1',
      tags: [],
      updated_at: '2026-01-01',
      status: 'active',
    });
    const metaRes = await ingestRagDocument({
      collection: 'rag_spec',
      document_type: 'standard',
      title: 'Doc',
      content: 'contenu suffisamment long pour passer la validation minimale.',
      dedupe: 'skip',
    });
    expect(metaRes.reason).toBe('duplicate_meta');

    storeMocks.findDuplicateRagDocument.mockResolvedValueOnce(null);
    storeMocks.findDuplicateByHash.mockResolvedValueOnce({
      id: 'existing-hash',
      title: 'Doc2',
      collection: 'rag_spec',
      document_type: 'standard',
      source: 's',
      normalized_path: 'x2.md',
      version: '1',
      tags: [],
      updated_at: '2026-01-01',
      status: 'active',
    });
    const hashRes = await ingestRagDocument({
      collection: 'rag_spec',
      document_type: 'standard',
      title: 'Doc2',
      content: 'contenu suffisamment long pour passer la validation minimale.',
      dedupe: 'skip',
    });
    expect(hashRes.reason).toBe('duplicate_hash');
    expect(storeMocks.findDuplicateByNormalizedTitleOverlap).not.toHaveBeenCalled();
  });
});
