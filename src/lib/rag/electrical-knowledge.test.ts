import { describe, expect, it } from 'vitest';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { collectDatasheetsLocal } from './electrical-knowledge';

async function mkTmp() {
  return fs.mkdtemp(path.join(os.tmpdir(), 'rag-elk-'));
}

async function writeJson(p: string, v: unknown) {
  await fs.mkdir(path.dirname(p), { recursive: true });
  await fs.writeFile(p, JSON.stringify(v, null, 2), 'utf8');
}

async function writeText(p: string, v: string) {
  await fs.mkdir(path.dirname(p), { recursive: true });
  await fs.writeFile(p, v, 'utf8');
}

describe('collectDatasheetsLocal (RAG-ELK-LOT1)', () => {
  it('collecte une datasheet locale NE555 pour U1 et produit un manifest traçable', async () => {
    const root = await mkTmp();
    const base = path.join(root, 'rag_spec', 'datasheet');
    await writeText(path.join(base, 'spec_ne555.md'), '# NE555\nVCC 4.5..16V');
    await writeJson(path.join(base, 'spec_ne555.meta.json'), {
      id: 'spec_ne555',
      collection: 'rag_spec',
      document_type: 'datasheet',
      title: 'NE555 Timer Datasheet (TI)',
      component: 'NE555',
      source: 'TI datasheet',
      normalized_path: path.join(base, 'spec_ne555.md'),
      status: 'active',
      updated_at: '2026-01-01T00:00:00.000Z',
    });

    const manifest = await collectDatasheetsLocal(['U1'], { ragRoot: root, projectId: 'p1', now: () => new Date('2026-12-16T00:00:00.000Z') });

    expect(manifest.projectId).toBe('p1');
    expect(manifest.generatedAt).toBe('2026-12-16T00:00:00.000Z');
    expect(manifest.entries).toHaveLength(1);
    expect(manifest.unknowns).toHaveLength(0);
    expect(manifest.entries[0]).toMatchObject({ ref: 'U1', sourceType: 'local-rag', matchedBy: 'ne555' });
    expect(manifest.entries[0].hash).toMatch(/^[a-f0-9]{64}$/);
    expect(manifest.entries[0].source).toBe('TI datasheet');
  });

  it('retourne unknown explicite quand aucune datasheet locale ne correspond', async () => {
    const root = await mkTmp();
    const manifest = await collectDatasheetsLocal(['C1', 'D1'], { ragRoot: root, fixturesRoot: path.join(root, 'no-fixtures'), now: () => new Date('2026-12-16T00:00:00.000Z') });
    expect(manifest.entries).toHaveLength(0);
    expect(manifest.unknowns).toHaveLength(2);
    expect(manifest.unknowns[0].ref).toBe('C1');
    expect(manifest.unknowns[0].reason).toContain('Aucune datasheet locale trouvée');
    expect(manifest.unknowns[1].ref).toBe('D1');
  });

  it('hash est déterministe pour le même contenu', async () => {
    const root = await mkTmp();
    const base = path.join(root, 'rag_spec', 'datasheet');
    await writeText(path.join(base, 'spec_ne555.md'), '# NE555\nVCC 4.5..16V');
    await writeJson(path.join(base, 'spec_ne555.meta.json'), {
      id: 'spec_ne555', collection: 'rag_spec', document_type: 'datasheet', title: 'NE555', component: 'NE555',
      source: 'local', normalized_path: path.join(base, 'spec_ne555.md'), status: 'active', updated_at: '2026-01-01T00:00:00.000Z',
    });
    const a = await collectDatasheetsLocal(['U1'], { ragRoot: root, now: () => new Date('2026-12-16T00:00:00.000Z') });
    const b = await collectDatasheetsLocal(['U1'], { ragRoot: root, now: () => new Date('2026-12-16T00:00:00.000Z') });
    expect(a.entries[0].hash).toBe(b.entries[0].hash);
  });

  it('manifest vide quand aucune ref demandée', async () => {
    const root = await mkTmp();
    const manifest = await collectDatasheetsLocal([], { ragRoot: root, now: () => new Date('2026-12-16T00:00:00.000Z') });
    expect(manifest.refs).toEqual([]);
    expect(manifest.entries).toEqual([]);
    expect(manifest.unknowns).toEqual([]);
  });

  it('ref inconnue (sans mapping) => unknown explicite (pas d\'invention)', async () => {
    const root = await mkTmp();
    const base = path.join(root, 'rag_spec', 'datasheet');
    await writeText(path.join(base, 'spec_ne555.md'), '# NE555');
    await writeJson(path.join(base, 'spec_ne555.meta.json'), {
      id: 'spec_ne555', collection: 'rag_spec', document_type: 'datasheet', title: 'NE555', component: 'NE555',
      source: 'local', normalized_path: path.join(base, 'spec_ne555.md'), status: 'active', updated_at: '2026-01-01T00:00:00.000Z',
    });
    const manifest = await collectDatasheetsLocal(['XYZ123'], { ragRoot: root, now: () => new Date('2026-12-16T00:00:00.000Z') });
    expect(manifest.entries).toHaveLength(0);
    expect(manifest.unknowns).toHaveLength(1);
    expect(manifest.unknowns[0].ref).toBe('XYZ123');
  });

  it('collecte les fixtures locales C1/C2/D1 (source fixture, pas de réseau)', async () => {
    const root = await mkTmp(); // empty rag root
    const manifest = await collectDatasheetsLocal(['C1', 'C2', 'D1'], { ragRoot: root, projectId: 'pfx', now: () => new Date('2026-12-17T00:00:00.000Z') });
    expect(manifest.unknowns).toHaveLength(0);
    expect(manifest.entries).toHaveLength(3);
    for (const e of manifest.entries) {
      expect(e.source).toBe('fixture');
      expect(e.sourceType).toBe('fixture');
      expect(e.hash).toMatch(/^[a-f0-9]{64}$/);
      expect(e.path).toContain('fixture_');
    }
    const refs = manifest.entries.map(e => e.ref).sort();
    expect(refs).toEqual(['C1','C2','D1']);
  });
});
