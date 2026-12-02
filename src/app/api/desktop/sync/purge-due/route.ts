import { NextResponse } from 'next/server';
import { purgeCutoff } from '@/lib/sync/purge-policy';
import { purgeDue } from '@/lib/sync/transit';

/**
 * POST /api/desktop/sync/purge-due — cron Vercel (quotidien).
 * Protégé par CRON_SECRET ; purge uniquement les lignes marquées syncedAt
 * depuis plus de SYNC_PURGE_DELAY_HOURS (24 h par défaut).
 */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json({ error: 'CRON_SECRET non configuré' }, { status: 503 });
  }
  const provided =
    req.headers.get('x-cron-secret') ??
    req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (provided !== secret) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });
  }

  try {
    const deleted = await purgeDue();
    console.info('[sync:purge] Lignes supprimées', deleted);
    return NextResponse.json({ ok: true, cutoff: purgeCutoff().toISOString(), deleted });
  } catch (error) {
    console.error('[sync:purge] Échec', error);
    return NextResponse.json({ error: 'Purge impossible' }, { status: 500 });
  }
}
