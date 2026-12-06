import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth-admin';
import { generateDesign } from '@/lib/pcb/design/design-engine';
import { getDesign } from '@/lib/pcb/design/design-store';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }

  try {
    const body = (await req.json().catch(() => ({}))) as { projectId?: string };
    const projectId = String(body.projectId || '').trim();
    if (!projectId) return NextResponse.json({ error: 'projectId requis' }, { status: 400 });
    const design = await generateDesign(projectId);
    return NextResponse.json({ ok: true, design });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Erreur génération design' }, { status: 500 });
  }
}

export async function GET(req: Request) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }
  const { searchParams } = new URL(req.url);
  const projectId = String(searchParams.get('projectId') || '').trim();
  if (!projectId) return NextResponse.json({ error: 'projectId requis' }, { status: 400 });
  const design = await getDesign(projectId);
  if (!design) return NextResponse.json({ error: 'DESIGN1 introuvable' }, { status: 404 });
  return NextResponse.json({ ok: true, design });
}
