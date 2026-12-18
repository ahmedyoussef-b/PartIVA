import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth-admin';
import {
  getCdcValidationState,
  updateCdcValidationState,
  verifyM1M2Compatibility,
} from '@/lib/pcb/cdc-validation-state';

export const runtime = 'nodejs';

// GET /api/cdc/validation-state?projectId=... - Récupérer l'état de validation CDC actuel
export async function GET(req: Request) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }

  try {
    const projectId = new URL(req.url).searchParams.get('projectId')?.trim() ?? '';
    if (!projectId) {
      return NextResponse.json({ ok: false, error: 'projectId requis' }, { status: 400 });
    }

    const state = await getCdcValidationState(projectId);
    return NextResponse.json(state);
  } catch (error) {
    console.error('[API:CDC] Erreur état validation:', error);
    return NextResponse.json({ ok: false, error: 'Erreur interne' }, { status: 500 });
  }
}

// POST /api/cdc/validation-state - Vérifier M1↔M2 ou mettre à jour l'état de validation
export async function POST(req: Request) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }

  try {
    const urlProjectId = new URL(req.url).searchParams.get('projectId')?.trim() ?? '';
    const body = (await req.json().catch(() => ({}))) as {
      projectId?: string;
      criteria?: Record<string, { verdict: 'vert' | 'rouge'; detail: string }>;
      commentaires?: string;
      projectContextJson?: unknown;
      action?: 'verify' | 'update';
      spec1Requirements?: unknown;
      options?: unknown;
    };
    const projectId = (body.projectId ?? urlProjectId).trim();
    if (!projectId) {
      return NextResponse.json({ ok: false, error: 'projectId requis' }, { status: 400 });
    }

    if (body.action === 'verify') {
      const result = await verifyM1M2Compatibility(
        projectId,
        body.spec1Requirements,
        body.options,
      );
      if (!result) {
        return NextResponse.json({ ok: false, error: 'Projet non trouvé' }, { status: 404 });
      }
      return NextResponse.json(result);
    }

    if (!body?.criteria) {
      return NextResponse.json({ error: 'projectId et critères requis' }, { status: 400 });
    }

    const updated = await updateCdcValidationState({
      projectId,
      criteria: body.criteria,
      commentaires: body.commentaires,
      projectContextJson: body.projectContextJson,
    });
    return NextResponse.json(updated);
  } catch (error) {
    console.error('[API:CDC] Erreur mise à jour état:', error);
    return NextResponse.json({ ok: false, error: 'Erreur interne' }, { status: 500 });
  }
}
