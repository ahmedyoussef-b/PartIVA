// LOT 4 / E.3-i — approuve une proposition et compile vers nets-*.json.
import { NextResponse } from 'next/server';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { requireAdmin } from '@/lib/auth-admin';
import { getProposalState, saveProposalState } from '@/lib/net/proposal-store';
import { compileNetlist, persistCompiled } from '@/lib/net/compiler';
import type { ElectricalGraph } from '@/lib/net/graph';

export const runtime = 'nodejs';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as { projectId?: string };
  const projectId = typeof body.projectId === 'string' ? body.projectId.trim() : '';
  if (!projectId) return NextResponse.json({ ok: false, error: 'projectId requis' }, { status: 400 });

  const state = await getProposalState(projectId);
  if (!state) return NextResponse.json({ ok: false, error: 'Aucune proposition générée' }, { status: 404 });
  const proposal = state.proposals.find((p) => p.id === id);
  if (!proposal) return NextResponse.json({ ok: false, error: 'Proposition introuvable' }, { status: 404 });
  const verification = state.verifications.find((v) => v.proposalId === id);
  if (!verification || !verification.readyToCompile) {
    return NextResponse.json(
      { ok: false, error: 'Proposition non prête à compiler', verification },
      { status: 422 },
    );
  }

  const graph = JSON.parse(
    await fs.readFile(
      path.join(process.cwd(), 'data', 'pcb-flux', projectId, 'placement-graph.json'),
      'utf8',
    ),
  ) as ElectricalGraph;
  const compiled = compileNetlist(projectId, proposal, graph, verification);
  if (!compiled.gate.ok) {
    return NextResponse.json({ ok: false, error: 'Gate R1 étendu en échec', gate: compiled.gate }, { status: 422 });
  }
  const file = await persistCompiled(projectId, compiled);
  state.approvedId = proposal.id;
  state.rejectedIds = state.rejectedIds.filter((x) => x !== proposal.id);
  await saveProposalState(projectId, state);
  return NextResponse.json({ ok: true, file, compiled });
}
