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
    case 'pcb_projects':
      return prisma.pcbProject.findMany({
        where: updatedFilter,
        orderBy: { updatedAt: 'asc' },
        skip,
        take: pageSize,
        select: {
          id: true,
          name: true,
          description: true,
          initialDescription: true,
          status: true,
          cadFileUrl: true,
          cadFileName: true,
          kicadFilePath: true,
          sourcingCache: true,
          cdcHash: true,
          requestId: true,
          createdAt: true,
          updatedAt: true,
        },
      });
    case 'pcb_requirements':
      return prisma.pcbRequirement.findMany({
        where: updatedFilter,
        orderBy: { updatedAt: 'asc' },
        skip,
        take: pageSize,
        select: {
          id: true,
          projectId: true,
          category: true,
          key: true,
          value: true,
          status: true,
          source: true,
          createdAt: true,
          updatedAt: true,
        },
      });
    case 'pcb_requirement_forms':
      return prisma.requirementForm.findMany({
        where: updatedFilter,
        orderBy: { updatedAt: 'asc' },
        skip,
        take: pageSize,
        select: { id: true, projectId: true, blocks: true, createdAt: true, updatedAt: true },
      });
    case 'pcb_requirement_answers':
      return prisma.requirementAnswer.findMany({
        where: updatedFilter,
        orderBy: { updatedAt: 'asc' },
        skip,
        take: pageSize,
        select: {
          id: true,
          formId: true,
          blockId: true,
          questionId: true,
          answer: true,
          status: true,
          createdAt: true,
          updatedAt: true,
        },
      });
    case 'pcb_components':
      return prisma.pcbComponent.findMany({
        where: updatedFilter,
        orderBy: { updatedAt: 'asc' },
        skip,
        take: pageSize,
        select: {
          id: true,
          projectId: true,
          reference: true,
          name: true,
          catalogId: true,
          symbol: true,
          footprint: true,
          model3d: true,
          properties: true,
          positionX: true,
          positionY: true,
          rotation: true,
          status: true,
          createdAt: true,
          updatedAt: true,
        },
      });
    case 'pcb_pins':
      return prisma.pcbPin.findMany({
        orderBy: { createdAt: 'asc' },
        skip,
        take: pageSize,
        select: {
          id: true,
          componentId: true,
          number: true,
          name: true,
          type: true,
          createdAt: true,
        },
      });
    case 'pcb_nets':
      return prisma.pcbNet.findMany({
        where: updatedFilter,
        orderBy: { updatedAt: 'asc' },
        skip,
        take: pageSize,
        select: {
          id: true,
          projectId: true,
          name: true,
          pins: true,
          source: true,
          status: true,
          createdAt: true,
          updatedAt: true,
        },
      });
    case 'pcb_proposals':
      return prisma.pcbProposal.findMany({
        orderBy: { createdAt: 'asc' },
        skip,
        take: pageSize,
        select: {
          id: true,
          projectId: true,
          action: true,
          target: true,
          payload: true,
          reason: true,
          status: true,
          requiresValidation: true,
          createdAt: true,
          resolvedAt: true,
        },
      });
    case 'pcb_validations':
      return prisma.pcbValidation.findMany({
        orderBy: { createdAt: 'asc' },
        skip,
        take: pageSize,
        select: {
          id: true,
          projectId: true,
          type: true,
          status: true,
          report: true,
          createdAt: true,
        },
      });
    case 'pcb_checkpoints':
      return prisma.pcbCheckpoint.findMany({
        orderBy: { createdAt: 'asc' },
        skip,
        take: pageSize,
        select: { id: true, projectId: true, label: true, snapshot: true, createdAt: true },
      });
    case 'pcb_versions':
      return prisma.pcbVersion.findMany({
        orderBy: { createdAt: 'asc' },
        skip,
        take: pageSize,
        select: { id: true, projectId: true, version: true, snapshot: true, createdAt: true },
      });
    case 'pcb_routing_attempts':
      return prisma.pcbRoutingAttempt.findMany({
        orderBy: { createdAt: 'asc' },
        skip,
        take: pageSize,
        select: {
          id: true,
          projectId: true,
          score: true,
          tracks: true,
          violations: true,
          placement: true,
          routing: true,
          createdAt: true,
        },
      });
    case 'pcb_wizard_validations':
      return prisma.pcbWizardValidation.findMany({
        orderBy: { createdAt: 'asc' },
        skip,
        take: pageSize,
        select: { id: true, projectId: true, step: true, validatedBy: true, createdAt: true },
      });
    case 'pcb_component_catalog':
      return prisma.componentCatalog.findMany({
        where: updatedFilter,
        orderBy: { updatedAt: 'asc' },
        skip,
        take: pageSize,
        select: {
          id: true,
          name: true,
          componentType: true,
          category: true,
          symbol: true,
          footprint: true,
          model3d: true,
          supplier: true,
          supplierRef: true,
          createdAt: true,
          updatedAt: true,
        },
      });
    case 'pcb_component_prices':
      return prisma.componentPrice.findMany({
        where: updatedFilter,
        orderBy: { updatedAt: 'asc' },
        skip,
        take: pageSize,
        select: {
          id: true,
          catalogId: true,
          price: true,
          currency: true,
          supplier: true,
          stockStatus: true,
          stock: true,
          updatedAt: true,
        },
      });
    default:
      return [];
  }
}
