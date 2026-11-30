import { NextRequest, NextResponse } from 'next/server';
import { headers } from 'next/headers';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getSyncTable } from '@/lib/sync/tables';

/**
 * E8P-S04 — GET /api/desktop/sync/pull?table=<name>&since=<ISO>&skip=<n>
 *
 * Pull unidirectionnel web → local (D-E8P-S01-2) :
 * - tables incrémentales (updatedAt) : filtre `since` si fourni ;
 * - pagination : take = pageSize (500) + skip côté client.
 *
 * Sécurité : whitelist des tables (getSyncTable), delegates Prisma uniquement,
 * champs exposés = miroir de la migration locale (search_vector et embeddings
 * exclus — respectivement tsvector web et D-E8P-S01-11 différé).
 */

export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user) {
    return NextResponse.json({ message: 'Non authentifié' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const table = searchParams.get('table');

  if (!table) {
    return NextResponse.json({ message: 'Paramètre table manquant' }, { status: 400 });
  }

  const def = getSyncTable(table);
  if (!def) {
    return NextResponse.json({ message: 'Table inconnue' }, { status: 400 });
  }

  const sinceParam = searchParams.get('since');
  let since: Date | null = null;
  if (def.incremental && sinceParam) {
    const parsed = new Date(sinceParam);
    if (Number.isNaN(parsed.getTime())) {
      return NextResponse.json({ message: 'since invalide (ISO 8601 attendu)' }, { status: 400 });
    }
    since = parsed;
  }

  const skipParam = searchParams.get('skip');
  let skip = 0;
  if (skipParam !== null) {
    const parsedSkip = Number(skipParam);
    if (!Number.isInteger(parsedSkip) || parsedSkip < 0) {
      return NextResponse.json({ message: 'skip invalide (entier ≥ 0 attendu)' }, { status: 400 });
    }
    skip = parsedSkip;
  }

  const data = await fetchTable(def.name, since, skip, def.pageSize);

  return NextResponse.json(
    { table, count: data.length, since: sinceParam ?? null, skip, data },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

async function fetchTable(
  name: string,
  since: Date | null,
  skip: number,
  pageSize: number,
): Promise<unknown[]> {
  const updatedFilter = since ? { updatedAt: { gt: since } } : undefined;

  switch (name) {
    case 'request':
      return prisma.request.findMany({
        where: updatedFilter,
        orderBy: { updatedAt: 'asc' },
        skip,
        take: pageSize,
        select: {
          id: true,
          clientId: true,
          machineRef: true,
          partDescription: true,
          partFunction: true,
          suspectedMaterial: true,
          quantity: true,
          urgency: true,
          status: true,
          photos: true,
          createdAt: true,
          updatedAt: true,
        },
      });
    case 'components':
      return prisma.componentCatalog.findMany({
        where: updatedFilter,
        orderBy: { createdAt: 'asc' },
        skip,
        take: pageSize,
        select: {
          id: true,
          name: true,
          category: true,
          symbol: true,
          footprint: true,
          model3d: true,
          supplier: true,
          supplierRef: true,
          createdAt: true,
          updatedAt: true,
          prices: {
            orderBy: { updatedAt: 'desc' },
            take: 1,
            select: { price: true, currency: true },
          },
        },
      });
    default:
      return [];
  }
}
