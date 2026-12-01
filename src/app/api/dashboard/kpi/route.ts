import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth-admin';

/**
 * KPI admin — refonte PCB-only (RPO-2).
 * Six indicateurs PCB : projets, demandes PCB en attente, exigences validées,
 * routages sans violation, score de routage moyen, exports fabrication.
 */
export async function GET() {
  console.info('[DASHBOARD:KPI] Requête reçue', { timestamp: new Date().toISOString() });

  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    const status = message === 'Forbidden' ? 403 : 401;
    return NextResponse.json({ error: message }, { status });
  }

  try {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const [
      pendingCount,
      qualifyingCount,
      completedLast30,
      closedLast30,
      totalPcbProjects,
      pendingPcbRequests,
      validatedRequirements,
      drcCleanCount,
      routingScore,
      fabricationExports,
    ] = await Promise.all([
      prisma.request.count({ where: { status: 'PENDING' } }),
      prisma.request.count({ where: { status: 'REVIEW' } }),
      prisma.request.count({
        where: { status: 'COMPLETED', updatedAt: { gte: thirtyDaysAgo } },
      }),
      prisma.request.count({
        where: { status: { in: ['COMPLETED', 'REJECTED'] }, updatedAt: { gte: thirtyDaysAgo } },
      }),
      prisma.pcbProject.count(),
      prisma.request.count({ where: { type: 'PCB', status: 'PENDING' } }),
      prisma.pcbRequirement.count({ where: { status: 'confirmed' } }),
      prisma.pcbRoutingAttempt.count({ where: { violations: 0 } }),
      prisma.pcbRoutingAttempt.aggregate({ _avg: { score: true } }),
      prisma.pcbVersion.count(),
    ]);

    let tauxSucces = 0;
    if (closedLast30 > 0) {
      tauxSucces = Number(((completedLast30 / closedLast30) * 100).toFixed(1));
    } else if (completedLast30 > 0) {
      tauxSucces = 100;
    }

    const result = {
      demandesEnAttente: pendingCount + qualifyingCount,
      tauxSucces,
      totalPcbProjects,
      pendingPcbRequests,
      validatedRequirements,
      drcCleanCount,
      averageRoutingScore: routingScore._avg.score ?? 0,
      fabricationExports,
      lastUpdated: new Date().toISOString(),
    };

    console.info('[DASHBOARD:KPI] Données renvoyées', { kpis: result });

    return NextResponse.json(result, {
      headers: {
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120',
      },
    });
  } catch (error) {
    console.error('[api/dashboard/kpi] Failed to fetch:', error);
    return NextResponse.json({ error: 'Failed to fetch KPI data' }, { status: 500 });
  }
}
