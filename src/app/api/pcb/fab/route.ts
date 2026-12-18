import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth-admin';
import { generateGerber } from '@/lib/pcb/fab/fab-engine';
import { getGerber } from '@/lib/pcb/fab/fab-store';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  try { await requireAdmin(); } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }
  try {
    const body = (await req.json().catch(() => ({}))) as { projectId?: string; manufacturer?: 'JLCPCB' | 'PCBWay' | 'Generic' };
    const projectId = String(body.projectId || '').trim();
    if (!projectId) return NextResponse.json({ error: 'projectId requis' }, { status: 400 });
    const gerber = await generateGerber(projectId, body.manufacturer || 'JLCPCB');
    return NextResponse.json({ ok: true, gerber });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Erreur génération Gerber' }, { status: 500 });
  }
}

export async function GET(req: Request) {
  try { await requireAdmin(); } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }
  const { searchParams } = new URL(req.url);
  const projectId = String(searchParams.get('projectId') || '').trim();
  if (!projectId) return NextResponse.json({ error: 'projectId requis' }, { status: 400 });
  const gerber = await getGerber(projectId);
  if (!gerber) return NextResponse.json({ error: 'GERBER1 introuvable' }, { status: 404 });
  return NextResponse.json({ ok: true, gerber });
}
