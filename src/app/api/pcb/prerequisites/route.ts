import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth-admin';
import { checkDevicePrerequisites } from '@/lib/pcb/prerequisites';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Diagnostic des dépendances du poste. Exécuté par le sidecar Tauri : en mode
 * web, il contrôlerait le serveur et non le device de l'admin — on le refuse.
 */
export async function GET() {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }

  if (process.env.PARTIVA_DESKTOP !== '1') {
    return NextResponse.json(
      {
        error: 'TAURI_REQUIRED',
        message: 'Le diagnostic matériel n’est disponible que depuis PartIVA Desktop.',
      },
      { status: 403 },
    );
  }

  const report = await checkDevicePrerequisites();
  return NextResponse.json(report, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
}
