import { notFound } from 'next/navigation';
import { getProposalState } from '@/lib/net/proposal-store';
import { NetDecisionPanel } from '@/components/pcb/NetDecisionPanel';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ projectId: string }>;
}

export default async function NetProposalsPage({ params }: Props) {
  const { projectId } = await params;
  const state = await getProposalState(projectId);
  if (!state) notFound();

  return (
    <main className="mx-auto max-w-4xl space-y-3 p-4">
      <div>
        <h1 className="text-lg font-semibold">NET Proposals — décision</h1>
        <p className="text-xs text-muted-foreground">
          Projet {state.projectId} · généré {state.generatedAt} · source {`data/pcb-flux/${state.projectId}/net-proposals.json`}
        </p>
        <a className="text-xs underline" href={`/admin/pcb/${state.projectId}/net-proposals/diagnostics`}>Diagnostics (graphe/Pin/compat/conflits/inférence)</a>
      </div>
      <NetDecisionPanel
        projectId={state.projectId}
        proposals={state.proposals}
        verifications={state.verifications}
        approvedId={state.approvedId}
        rejectedIds={state.rejectedIds}
      />
    </main>
  );
}
