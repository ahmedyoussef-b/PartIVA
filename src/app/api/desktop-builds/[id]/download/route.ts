import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth-admin';
import { prisma } from '@/lib/prisma';

export const runtime = 'nodejs';

function contentTypeFor(fileName: string): string {
  const ext = fileName.toLowerCase().split('.').pop();
  if (ext === 'exe') return 'application/vnd.microsoft.portable-executable';
  if (ext === 'msi') return 'application/x-msi';
  if (ext === 'dmg') return 'application/x-apple-diskimage';
  if (ext === 'zip') return 'application/zip';
  return 'application/octet-stream';
}

/** Téléchargement contrôlé : admin uniquement, Blob ou fichier local historique. */
export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ error: message }, { status: message === 'Forbidden' ? 403 : 401 });
  }

  const { id } = await context.params;
  const installer = await prisma.desktopInstaller.findUnique({ where: { id } });
  if (!installer) {
    return NextResponse.json({ error: 'Installateur introuvable' }, { status: 404 });
  }

  const rawUrl = installer.fileUrl.trim();
  let fileName = `partiva-${installer.version}.${installer.fileType}`;
  try {
    const lastSegment = rawUrl.split('/').pop()?.split('?')[0];
    if (lastSegment) fileName = decodeURIComponent(lastSegment);
  } catch {
    // URL mal formée : on garde le nom générique.
  }
  let body: BodyInit;
  let sizeHeader: string | undefined;

  try {
    if (/^https?:\/\//i.test(rawUrl)) {
      // Vercel Blob : le fichier est public sur le stockage mais l'accès est
      // filtré ici par requireAdmin, pas par l'URL directe.
      const response = await fetch(rawUrl, { cache: 'no-store' });
      if (!response.ok) {
        return NextResponse.json(
          { error: `Téléchargement Blob impossible (${response.status})` },
          { status: 502 },
        );
      }
      body = response.body as BodyInit;
      sizeHeader = response.headers.get('content-length') ?? String(installer.fileSize);
    } else {
      const base = path.resolve(process.cwd(), 'public');
      const safeName = path.basename(rawUrl).replace(/\.\./g, '');
      const filePath = path.join(base, 'builds', safeName);
      if (!existsSync(filePath)) {
        return NextResponse.json({ error: 'Fichier introuvable' }, { status: 404 });
      }
      body = readFileSync(filePath);
      sizeHeader = String(installer.fileSize);
    }
  } catch (error) {
    console.error('desktop-builds download error:', error);
    return NextResponse.json({ error: 'Téléchargement impossible' }, { status: 500 });
  }

  return new NextResponse(body, {
    headers: {
      'Content-Type': contentTypeFor(fileName),
      'Content-Disposition': `attachment; filename="${fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}"`,
      ...(sizeHeader ? { 'Content-Length': sizeHeader } : {}),
      'Cache-Control': 'no-store, max-age=0',
    },
  });
}
