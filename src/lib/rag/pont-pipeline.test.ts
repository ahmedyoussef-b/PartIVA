import { describe, expect, it } from 'vitest';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { collectSources } from './pont-collector';
import { normalizeSource } from './pont-normalizer';
import { enrichSource } from './pont-enricher';
import { routeSource } from './pont-router';
import { runPipeline } from './pont-pipeline';

const FIXTURES = 'src/lib/rag/fixtures/electrical';

describe('RAG-PONT-LOT2 pipeline (local-only, no network)', () => {
  it('collector lit les sources locales fixtures (déterministe, no network)', async () => {
    const sources = await collectSources({ roots: [FIXTURES] });
    expect(sources.length).toBeGreaterThanOrEqual(3);
    const byName = sources.map((s) => s.relativePath);
    expect(byName.some((p) => p.endsWith('fixture_c1_capacitor.md'))).toBe(true);
    expect(byName.some((p) => p.endsWith('fixture_d1_led.md'))).toBe(true);
    // only local files
    for (const s of sources) {
      expect(s.provenance.kind).toBe('local_file');
      expect(s.contentHash).toMatch(/^[a-f0-9]{64}$/);
      expect(s.path).not.toMatch(/^https?:/);
    }
  });

  it('normalizer produit titre + chunks + collectionHint rag_spec pour fixture datasheet', async () => {
    const sources = await collectSources({ roots: [FIXTURES] });
    const c1 = sources.find((s) => s.relativePath.endsWith('fixture_c1_capacitor.md'));
    expect(c1).toBeTruthy();
    const norm = await normalizeSource(c1!);
    expect(norm.title.toLowerCase()).toContain('c1');
    expect(norm.documentType).toBe('datasheet');
    expect(norm.collectionHint).toBe('rag_spec');
    expect(norm.chunks.length).toBeGreaterThan(0);
  });

  it('enricher extrait composant fixture et marque needs_review (pas d invention)', async () => {
    const sources = await collectSources({ roots: [FIXTURES] });
    const c1 = sources.find((s) => s.relativePath.endsWith('fixture_c1_capacitor.md'))!;
    const norm = await normalizeSource(c1);
    const enriched = enrichSource(norm);
    expect(enriched.components.length).toBeGreaterThan(0);
    expect(enriched.components[0].name).toBe('C1');
    // no invented rules
    expect(enriched.rules.length).toBe(0);
    expect(enriched.enrichment.status === 'partial' || enriched.enrichment.status === 'ok').toBe(true);
  });

  it('router oriente vers rag_spec et cible prisma componentCatalog (sans RuleApplication/RuleValidation)', async () => {
    const sources = await collectSources({ roots: [FIXTURES] });
    const c1 = sources.find((s) => s.relativePath.endsWith('fixture_c1_capacitor.md'))!;
    const plan = routeSource(enrichSource(await normalizeSource(c1)));
    expect(plan.targets.rag?.collection).toBe('rag_spec');
    expect(plan.targets.prisma.componentCatalog[0].name).toBe('C1');
    expect(plan.targets.prisma.ruleApplications).toEqual([]);
    expect(plan.targets.prisma.ruleValidations).toEqual([]);
  });

  it('pipeline complet dryRun retourne résumé déterministe (no network)', async () => {
    const res = await runPipeline({ roots: [FIXTURES], dryRun: true, limit: 10 });
    expect(res.ok).toBe(true);
    expect(res.options.noNetwork).toBe(true);
    expect(res.collected.length).toBeGreaterThanOrEqual(3);
    expect(res.enrichedSummary.components).toBeGreaterThanOrEqual(3);
    expect(res.routedSummary.rag).toBeGreaterThanOrEqual(3);
    expect(res.indexReports.length).toBe(res.collected.length);
    // no db writes in dryRun
    for (const r of res.indexReports) {
      expect(r.dbIndexed).toBe(false);
      expect(r.ragIndexed).toBe(false);
    }
  });

  it('pipeline écrit manifest + artefacts route.json quand outputDir fourni', async () => {
    const outDir = path.join('docs', 'sessions', 'preuves', '2026-12-15', 'RAG-PONT-LOT2-SCRIPTS', '_tmp_test_out');
    const abs = path.join(process.cwd(), outDir);
    await fs.rm(abs, { recursive: true, force: true });
    const res = await runPipeline({ roots: [FIXTURES], dryRun: false, outputDir: outDir, limit: 2 });
    expect(res.indexReports.length).toBe(2);
    const manifest = JSON.parse(await fs.readFile(path.join(abs, 'manifest.json'), 'utf8'));
    expect(manifest.ok).toBe(true);
    expect(manifest.collected.length).toBe(2);
    const files = await fs.readdir(abs);
    expect(files.some((f) => f.endsWith('.route.json'))).toBe(true);
    await fs.rm(abs, { recursive: true, force: true });
  });
});
