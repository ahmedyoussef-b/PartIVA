// Liste des installateurs — réservée aux administrateurs.
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth-admin';
import { prisma } from '@/lib/prisma';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ error: message }, { status: message === 'Forbidden' ? 403 : 401 });
  }

  try {
    const latestOnly = new URL(request.url).searchParams.get('latest') === 'true';

    const installers = await prisma.desktopInstaller.findMany({
      where: latestOnly ? { isLatest: true } : undefined,
      orderBy: { createdAt: 'desc' },
    });

    const builds = installers.map((i) => ({
      id: i.id,
      version: i.version,
      os: i.os,
      arch: 'x86_64',
      format: i.fileType,
      filename: i.fileUrl.split('/').pop() ?? i.fileUrl,
      size: i.fileSize,
      downloadUrl: `/api/desktop-builds/${i.id}/download`,
      publishedAt: i.createdAt?.toISOString(),
      isLatest: i.isLatest,
    }));

    return NextResponse.json({ builds }, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
  } catch (error) {
    console.error('desktop-builds list error:', error);
    return NextResponse.json({ builds: [], error: 'Liste indisponible' }, { status: 500 });
  }
}
