import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/auth-admin';
import { runPipeline } from '@/lib/rag/pont-pipeline';

export const runtime = 'nodejs';

const BodySchema = z.object({
  projectId: z.string().min(1),
  roots: z.array(z.string().min(1)).optional(),
  limit: z.number().int().positive().max(500).optional(),
  dryRun: z.boolean().optional().default(true),
  enableDb: z.boolean().optional().default(false),
  out: z.string().min(1).optional(),
});

export async function POST(req: Request) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'invalid_json' }, { status: 400 });
  }

  const parsed = BodySchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: 'invalid_body', issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const body = parsed.data;

  if (body.enableDb === true) {
    return NextResponse.json(
      {
        ok: false,
        error: 'enable_db_refused',
        reason: 'endpoint web ne persiste pas ; utiliser CLI local --enableDb',
      },
      { status: 409 },
    );
  }

  try {
    const result = await runPipeline({
      roots: body.roots,
      limit: body.limit,
      dryRun: body.dryRun,
      enableDb: false,
      outputDir: body.out,
    });

    return NextResponse.json({
      ok: result.ok,
      runId: result.runId,
      collected: result.collected,
      normalized: result.normalized,
      enrichedSummary: result.enrichedSummary,
      routedSummary: result.routedSummary,
      indexReports: result.indexReports,
      warnings: result.warnings,
      noNetwork: result.options.noNetwork,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'pont_pipeline_failed';
    return NextResponse.json({ ok: false, error: 'pipeline_failed', message }, { status: 500 });
  }
}
