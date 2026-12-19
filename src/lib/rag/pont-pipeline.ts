import { promises as fs } from 'node:fs';
import path from 'node:path';
import { collectSources, type CollectOptions } from './pont-collector';
import { normalizeSource } from './pont-normalizer';
import { enrichSource } from './pont-enricher';
import { routeSource } from './pont-router';
import { indexSource } from './pont-indexer';
import type { PontPipelineResult, RoutePlan } from './pont-types';

const ROOT = process.cwd();

export interface RunPipelineOptions extends CollectOptions {
  outputDir?: string;
  dryRun?: boolean;
  enableDb?: boolean;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- prisma dynamic delegate access
  prisma?: any;
  /** Limit number of sources (for tests/proofs). */
  limit?: number;
}

export async function runPipeline(options: RunPipelineOptions = {}): Promise<PontPipelineResult> {
  const runId = `pont-${Date.now()}`;
  const collectedAt = new Date().toISOString();
  const roots = options.roots && options.roots.length > 0 ? options.roots : ['rag_data', 'src/lib/rag/fixtures/electrical'];
  const dryRun = options.dryRun ?? !options.outputDir;
  const outputDir = options.outputDir ?? 'data/rag-pont/runs/' + runId;

  let collected = await collectSources({ roots, includeMeta: options.includeMeta });
  if (typeof options.limit === 'number') collected = collected.slice(0, options.limit);

  const plans: RoutePlan[] = [];
  const normalizedSummary: PontPipelineResult['normalized'] = [];
  const warnings: string[] = [];

  for (const source of collected) {
    try {
      const normalized = await normalizeSource(source);
      const enriched = enrichSource(normalized);
      const plan = routeSource(enriched);
      plans.push(plan);
      normalizedSummary.push({
        source: normalized.source,
        title: normalized.title,
        documentType: normalized.documentType,
        collectionHint: normalized.collectionHint,
        warnings: normalized.warnings,
        chunkCount: normalized.chunks.length,
      });
    } catch (e) {
      warnings.push(`source_failed:${source.relativePath}:${e instanceof Error ? e.message : String(e)}`);
    }
  }

  const indexReports = [] as PontPipelineResult['indexReports'];
  for (const plan of plans) {
    const report = await indexSource(plan, { outputDir, dryRun, enableDb: options.enableDb, prisma: options.prisma });
    indexReports.push(report);
  }

  const result: PontPipelineResult = {
    ok: true,
    runId,
    collectedAt,
    options: { roots, dryRun, noNetwork: true },
    collected,
    normalized: normalizedSummary,
    enrichedSummary: {
      rules: plans.reduce((a, p) => a + p.targets.prisma.rules.length, 0),
      references: plans.reduce((a, p) => a + p.targets.prisma.cdcReferences.length, 0),
      components: plans.reduce((a, p) => a + p.targets.prisma.componentCatalog.length, 0),
      needsReview: plans.reduce((a, p) => a + p.enriched.enrichment.needs_review.length, 0),
    },
    routedSummary: {
      rag: plans.filter((p) => !!p.targets.rag).length,
      prismaRules: plans.reduce((a, p) => a + p.targets.prisma.rules.length, 0),
      prismaRefs: plans.reduce((a, p) => a + p.targets.prisma.cdcReferences.length, 0),
      prismaComponents: plans.reduce((a, p) => a + p.targets.prisma.componentCatalog.length, 0),
    },
    indexReports,
    warnings,
  };

  // write manifest when not dryRun
  if (!dryRun) {
    const absOut = path.isAbsolute(outputDir) ? outputDir : path.join(ROOT, outputDir);
    await fs.mkdir(absOut, { recursive: true });
    await fs.writeFile(path.join(absOut, 'manifest.json'), JSON.stringify(result, null, 2), 'utf8');
  }

  return result;
}
