import { NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth';
import { markSynced } from '@/lib/sync/transit';
import { SYNC_TABLES } from '@/lib/sync/tables';

/**
 * POST /api/desktop/sync/complete — appelé par Tauri après un commit local
 * réussi. Marque comme `syncedAt` les seules lignes réellement écrites, afin
 * que le cron de purge ne supprime que des données déjà présentes en local.
 */
export async function POST(req: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) {
    return NextResponse.json({ message: 'Non authentifié' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Body JSON invalide' }, { status: 400 });
  }

  const tables = (body as { tables?: unknown })?.tables;
  if (!Array.isArray(tables)) {
    return NextResponse.json({ error: 'tables doit être un tableau' }, { status: 400 });
  }

  const allowed = new Set(SYNC_TABLES.map((table) => table.name));
  const at = new Date();
  const marked: Record<string, number> = {};

  try {
    for (const entry of tables) {
      const name = (entry as { name?: unknown })?.name;
      const ids = (entry as { ids?: unknown })?.ids;
      if (typeof name !== 'string' || !allowed.has(name) || !Array.isArray(ids)) {
        return NextResponse.json({ error: 'Entrée de table invalide' }, { status: 400 });
      }
      const stringIds = ids.filter((id): id is string => typeof id === 'string').slice(0, 5000);
      marked[name] = await markSynced(name, stringIds, at);
    }
  } catch (error) {
    console.error('[sync:complete] Échec marquage', error);
    return NextResponse.json({ error: 'Marquage impossible' }, { status: 500 });
  }

  return NextResponse.json(
    { ok: true, syncedAt: at.toISOString(), marked },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
