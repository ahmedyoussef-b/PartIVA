import { NextRequest, NextResponse } from 'next/server';
import { getWebPrisma } from '@/lib/prisma-web';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Destructive: deletes web PCB projects that are already marked syncedAt.
// Requires explicit confirmation string. No deletion without confirmation.
const REQUIRED_CONFIRM = 'PURGE_WEB_SYNCED';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const confirm = String(body?.confirm || '');
    const dryRun = body?.dryRun !== false; // default true (safe)
    const limit = Number.isFinite(body?.limit) ? Math.max(1, Math.min(200, Number(body.limit))) : 200;

    const web = getWebPrisma();
    const candidates = await web.pcbProject.findMany({
      where: { syncedAt: { not: null } },
      orderBy: { syncedAt: 'asc' },
      take: limit,
      select: { id: true, name: true, status: true, syncedAt: true, createdAt: true },
    });

    const report: { ok: boolean; dryRun: boolean; requiredConfirm: string; confirmed: boolean; candidateCount: number; candidates: unknown[]; deletedProjectIds: string[]; note: string; deleteResult?: unknown; error?: string } = {
      ok: true,
      dryRun,
      requiredConfirm: REQUIRED_CONFIRM,
      confirmed: confirm === REQUIRED_CONFIRM,
      candidateCount: candidates.length,
      candidates,
      deletedProjectIds: [] as string[],
      note: 'No deletion performed unless dryRun=false and confirm matches exactly.',
    };

    if (dryRun) return NextResponse.json(report);
    if (confirm !== REQUIRED_CONFIRM) {
      return NextResponse.json({ ...report, ok: false, error: 'Confirmation explicite manquante/invalide. Aucune suppression effectuée.' }, { status: 400 });
    }

    const ids = candidates.map((p) => String((p as { id: string }).id));
    if (ids.length === 0) {
      return NextResponse.json({ ...report, ok: true, deletedProjectIds: [] });
    }

    // Delete projects (cascade will remove related rows if FK cascade is configured).
    const result = await web.pcbProject.deleteMany({ where: { id: { in: ids }, syncedAt: { not: null } } });
    report.deletedProjectIds = ids;
    report.deleteResult = result;
    return NextResponse.json(report);
  } catch (e: unknown) {
    return NextResponse.json({ ok: false, error: String((e as { message?: unknown })?.message || e) }, { status: 500 });
  }
}
