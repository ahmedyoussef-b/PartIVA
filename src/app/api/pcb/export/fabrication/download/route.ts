import { readFileSync } from 'node:fs';
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth-admin';
import { consumeFabricationArchive } from '@/lib/pcb/fabrication-download';

export const runtime = 'nodejs';

/** Téléchargement streamé de l'archive générée par /api/pcb/export/fabrication. */
export async function GET(req: Request) {
  try {
    await requireAdmin();
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }

  const token = new URL(req.url).searchParams.get('token')?.trim() ?? '';
  if (!token) return NextResponse.json({ error: 'token requis' }, { status: 400 });
  const archive = consumeFabricationArchive(token);
  if (!archive) {
    return NextResponse.json(
      { error: 'Archive expirée ou introuvable. Relancez l’export fabrication.' },
      { status: 404 },
    );
  }

  const safeName = archive.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
  return new NextResponse(readFileSync(archive.filePath), {
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="${safeName}"`,
      'Cache-Control': 'no-store, max-age=0',
    },
  });
}
