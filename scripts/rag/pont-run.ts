#!/usr/bin/env node
/**
 * CLI locale - Pont d'approvisionnement RAG (LOT3)
 * Local-only, no-network. A1 non validé => pas d'endpoint.
 *
 * Usage:
 *   npx tsx scripts/rag/pont-run.ts --projectId=cmxcgfelq00002ofc4sty18if --dryRun
 *   npx tsx scripts/rag/pont-run.ts --projectId=... --enableDb   (optionnel, sqlite local)
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { runPipeline } from '../../src/lib/rag/pont-pipeline';

type Args = {
  projectId?: string;
  dryRun: boolean;
  enableDb: boolean;
  out?: string;
  limit?: number;
  roots?: string[];
};

export function parseArgs(argv: string[]): Args {
  const args: Args = { dryRun: true, enableDb: false };
  let dryRunExplicit = false;
  for (const a of argv) {
    if (a.startsWith('--projectId=')) args.projectId = a.slice('--projectId='.length) || undefined;
    else if (a === '--dryRun') { args.dryRun = true; dryRunExplicit = true; }
    else if (a === '--no-dryRun' || a === '--write') { args.dryRun = false; dryRunExplicit = true; }
    else if (a === '--enableDb') { args.enableDb = true; }
    else if (a.startsWith('--out=')) args.out = a.slice('--out='.length) || undefined;
    else if (a.startsWith('--limit=')) { const n = Number(a.slice('--limit='.length)); if (Number.isFinite(n) && n > 0) args.limit = n; }
    else if (a.startsWith('--roots=')) args.roots = a.slice('--roots='.length).split(',').map(s => s.trim()).filter(Boolean);
  }
  // enableDb implies actual DB writes unless dryRun explicitly forced.
  if (args.enableDb && !dryRunExplicit) args.dryRun = false;
  return args;
}

export async function run(argv: string[]) {
  const args = parseArgs(argv);
  if (!args.projectId) {
    throw new Error('projectId_required');
  }

  let prisma: unknown = undefined;
  if (args.enableDb) {
    // Local sqlite only (A6 pont). No postgres.
    const mod = await import('../../src/lib/prisma-local');
    prisma = mod.getLocalPrisma();
  }

  const result = await runPipeline({
    roots: args.roots,
    dryRun: args.dryRun,
    enableDb: args.enableDb,
    prisma: prisma as NonNullable<Parameters<typeof runPipeline>[0]>['prisma'],
    limit: args.limit,
  });

  const out = {
    projectId: args.projectId,
    mode: args.enableDb ? 'dryRun+db' : 'dryRun',
    cli: 'scripts/rag/pont-run.ts',
    noNetwork: true,
    result,
  };

  const outPath = args.out
    ? (path.isAbsolute(args.out) ? args.out : path.join(process.cwd(), args.out))
    : null;
  if (outPath) {
    await fs.mkdir(path.dirname(outPath), { recursive: true });
    await fs.writeFile(outPath, JSON.stringify(out, null, 2), 'utf8');
  }

  const summary = {
    projectId: args.projectId,
    dryRun: args.dryRun,
    enableDb: args.enableDb,
    collected: result.collected.length,
    normalized: result.normalized.length,
    rules: result.enrichedSummary.rules,
    references: result.enrichedSummary.references,
    components: result.enrichedSummary.components,
    needsReview: result.enrichedSummary.needsReview,
    rag: result.routedSummary.rag,
    dbIndexed: result.indexReports.filter(r => r.dbIndexed).length,
    warnings: result.warnings.length,
    out: outPath ? path.relative(process.cwd(), outPath) : null,
  };
  return { args, out, summary };
}

async function main() {
  const { summary } = await run(process.argv.slice(2));
  console.log(JSON.stringify(summary));
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]).includes('pont-run');
if (isDirect) {
  main().catch((e) => {
    console.error('ERROR:', e instanceof Error ? e.message : String(e));
    process.exit(1);
  });
}
