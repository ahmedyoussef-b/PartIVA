import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth-admin';
import { prisma } from '@/lib/prisma';
import { computePriceTotal } from '@/lib/pcb/price-total';
import { resolveCatalogId, type CatalogEntry } from '@/lib/pcb/component-price-match';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Coût BOM des composants VALIDÉS du projet (compteur du workflow Layout PCB 1).
 * Le prix de chaque composante est résolu depuis la BDD (locale en mode Tauri) :
 * catalogId explicite, sinon appariement par nom normalisé sur ComponentCatalog.
 * Lecture seule : ne modifie ni la BDD ni le plateau.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }

  const { id } = await params;
  const project = await prisma.pcbProject.findUnique({
    where: { id },
    select: {
      id: true,
      components: {
        select: {
          reference: true,
          name: true,
          catalogId: true,
          status: true,
          positionX: true,
          positionY: true,
        },
      },
    },
  });
  if (!project) return NextResponse.json({ error: 'Projet introuvable' }, { status: 404 });

  // Meme regle que l'affichage du board : seules les composantes validees ET
  // positionnees (donc reellement affichables) entrent dans le compteur.
  const validated = project.components.filter(
    (c) => c.status === 'validated' && c.positionX !== null && c.positionY !== null,
  );

  // Resolution du catalogue pour chaque composante validee.
  const catalogEntries: CatalogEntry[] = (await prisma.componentCatalog.findMany({
    select: { id: true, name: true },
  })) as CatalogEntry[];
  const lines = validated.map((c) => ({
    reference: c.reference,
    catalogId: resolveCatalogId(
      { reference: c.reference, name: c.name, catalogId: c.catalogId },
      catalogEntries,
    ),
  }));

  const catalogIds = Array.from(
    new Set(lines.map((l) => l.catalogId).filter((v): v is string => Boolean(v))),
  );
  const catalogs =
    catalogIds.length > 0
      ? await prisma.componentCatalog.findMany({
          where: { id: { in: catalogIds } },
          select: {
            id: true,
            prices: {
              orderBy: { updatedAt: 'desc' },
              take: 1,
              select: { price: true, currency: true },
            },
          },
        })
      : [];

  const prices = catalogs.map((c) => ({
    catalogId: c.id,
    unitPrice: c.prices[0]?.price ?? null,
    currency: c.prices[0]?.currency ?? undefined,
  }));

  const total = computePriceTotal(lines, prices);

  return NextResponse.json({
    ok: true,
    validatedCount: validated.length,
    totalComponents: project.components.length,
    ...total,
  });
}
