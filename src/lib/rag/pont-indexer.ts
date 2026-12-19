import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { IndexReport, RoutePlan } from './pont-types';

const ROOT = process.cwd();

function toPosix(p: string): string {
  return p.replace(/\\/g, '/');
}

async function ensureDir(dir: string) {
  await fs.mkdir(dir, { recursive: true });
}

export interface IndexOptions {
  /** Where to write JSON artifacts. Workspace-relative or absolute. */
  outputDir: string;
  /** Optional Prisma client (root/sqlite or web) with pont models. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- prisma dynamic delegate access
  prisma?: any;
  /** Enable DB upserts. Default false. */
  enableDb?: boolean;
  /** Dry-run: do not write files/DB. Default false. */
  dryRun?: boolean;
}

export async function indexSource(plan: RoutePlan, options: IndexOptions): Promise<IndexReport> {
  const warnings: string[] = [];
  const sourceId = plan.enriched.normalized.source.id;
  const outDir = path.isAbsolute(options.outputDir) ? options.outputDir : path.join(ROOT, options.outputDir);
  const artifacts: string[] = [];

  const db = { ruleCategories: 0, rules: 0, cdcReferences: 0, components: 0, ruleApplications: 0 as const, ruleValidations: 0 as const };

  // Artifact (always prepared) - deterministic JSON
  const artifact = {
    source: plan.enriched.normalized.source,
    title: plan.enriched.normalized.title,
    documentType: plan.enriched.normalized.documentType,
    collectionHint: plan.enriched.normalized.collectionHint,
    targets: {
      rag: plan.targets.rag ?? null,
      prisma: {
        ruleCategories: plan.targets.prisma.ruleCategories,
        rulesCount: plan.targets.prisma.rules.length,
        cdcReferencesCount: plan.targets.prisma.cdcReferences.length,
        componentCatalogCount: plan.targets.prisma.componentCatalog.length,
        ruleApplicationsCount: 0,
        ruleValidationsCount: 0,
      },
    },
    enrichment: plan.enriched.enrichment,
    warnings: plan.enriched.normalized.warnings,
  };
  const artifactPath = path.join(outDir, `${sourceId}.route.json`);
  if (!options.dryRun) {
    await ensureDir(outDir);
    await fs.writeFile(artifactPath, JSON.stringify(artifact, null, 2), 'utf8');
    artifacts.push(toPosix(path.relative(ROOT, artifactPath)));
  }

  // DB upsert (optional)
  let dbIndexed = false;
  if (options.enableDb && options.prisma && !options.dryRun) {
    try {
      const prisma = options.prisma;
      // RuleCategories + Rules
      for (const catName of plan.targets.prisma.ruleCategories) {
        const cat = await prisma.ruleCategory.upsert({
          where: { name: catName },
          update: {},
          create: { name: catName },
        });
        db.ruleCategories += 1;
        const catRules = plan.targets.prisma.rules.filter((r) => r.category === catName);
        for (const r of catRules) {
          // No unique natural key in schema; use deterministic id lookup by (name, categoryId, source) when possible.
          const existing = await prisma.rule.findFirst({ where: { name: r.name, categoryId: cat.id, source: r.source } });
          if (existing) {
            await prisma.rule.update({ where: { id: existing.id }, data: { description: r.description ?? existing.description } });
          } else {
            await prisma.rule.create({
              data: {
                name: r.name,
                description: r.description ?? null,
                source: r.source,
                status: r.verification_status === 'needs_review' ? 'pending_review' : 'active',
                categoryId: cat.id,
              },
            });
          }
          db.rules += 1;
        }
      }
      // CdcReference
      for (const ref of plan.targets.prisma.cdcReferences) {
        const existing = await prisma.cdcReference.findFirst({ where: { name: ref.name, sourceUrl: ref.sourceUrl ?? null } });
        if (existing) {
          await prisma.cdcReference.update({ where: { id: existing.id }, data: { context: ref.context ?? existing.context, status: ref.status } });
        } else {
          await prisma.cdcReference.create({
            data: {
              name: ref.name,
              function: ref.function ?? null,
              context: ref.context ?? null,
              sourceUrl: ref.sourceUrl ?? null,
              version: ref.version ?? null,
              status: ref.status,
            },
          });
        }
        db.cdcReferences += 1;
      }
      // ComponentCatalog (no unique constraint; deterministic dedupe by name+category+symbol+footprint not fully known)
      for (const c of plan.targets.prisma.componentCatalog) {
        const existing = await prisma.componentCatalog.findFirst({ where: { name: c.name } });
        if (!existing) {
          await prisma.componentCatalog.create({
            data: {
              name: c.name,
              componentType: c.componentType ?? null,
              category: c.componentType ?? 'unknown',
              symbol: 'unknown',
              footprint: 'unknown',
            },
          });
        }
        db.components += 1;
      }
      dbIndexed = true;
    } catch (e) {
      warnings.push(`db_index_failed:${e instanceof Error ? e.message : String(e)}`);
    }
  } else if (options.enableDb && !options.prisma) {
    warnings.push('db_enabled_but_no_prisma_client');
  }

  return {
    sourceId,
    ragIndexed: false, // no mutation of rag_data indexes in LOT2 (additif/safe)
    ragCollection: plan.targets.rag?.collection,
    dbIndexed,
    db,
    artifacts,
    warnings,
  };
}
