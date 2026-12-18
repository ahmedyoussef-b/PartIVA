import { NextResponse } from 'next/server';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { requireAdmin } from '@/lib/auth-admin';
import { getGerber } from '@/lib/pcb/fab/fab-store';

export const runtime = 'nodejs';
type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  try { await requireAdmin(); } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }
  const { id } = await ctx.params;
  const gerber = await getGerber(id);
  if (!gerber?.artifact.zipPath) return NextResponse.json({ error: 'Archive GERBER1 introuvable' }, { status: 404 });
  try {
    const buf = await fs.readFile(gerber.artifact.zipPath);
    const name = gerber.artifact.fileName || path.basename(gerber.artifact.zipPath);
    return new NextResponse(buf, {
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="${name}"`,
        'Content-Length': String(buf.byteLength),
      },
    });
  } catch {
    return NextResponse.json({ error: 'Fichier ZIP introuvable sur disque' }, { status: 404 });
  }
}
