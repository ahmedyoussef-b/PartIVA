import Link from 'next/link';
import { computeWizardState } from '@/lib/pcb/wizard-state';
import { PcbEditorProvider } from '@/components/pcb/PcbEditorProvider';
import { PcbLiveStateProvider } from '@/components/pcb/PcbLiveStateProvider';
import { ActionProgressProvider, ActionProgressBar } from '@/components/pcb/ActionProgressProvider';
import { PcbCanvas } from '@/components/pcb/PcbCanvas';
import { EnsureBoard } from './ensure-board';
import { WorkflowSteps } from './workflow-steps';

export const dynamic = 'force-dynamic';

/**
 * Layout PCB 1 (nouvelle page, Bloc E).
 * La page layout historique (`../page.tsx`) est gelée : elle reste fonctionnelle
 * et inchangée. Les évolutions du workflow se développent ici, par petits lots.
 */
export default async function PcbWorkflowPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = await params;
  const wizardState = await computeWizardState(projectId);
  if (!wizardState) {
    return <div className="p-6 text-red-600">Projet introuvable : {projectId}</div>;
  }

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-background">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-3 py-2 sm:px-4">
        <h1 className="truncate text-lg leading-tight font-bold text-foreground">
          Layout PCB 1 (nouveau workflow)
        </h1>
        <Link
          href={`/admin/pcb/${projectId}`}
          className="rounded border border-border px-3 py-2 text-sm text-foreground hover:bg-muted"
        >
          Ouvrir le layout historique
        </Link>
      </div>

      <PcbEditorProvider>
        <PcbLiveStateProvider projectId={projectId} initial={wizardState}>
          <ActionProgressProvider>
            <EnsureBoard projectId={projectId} />
            <div className="flex min-h-0 flex-1 flex-col p-3 sm:p-4">
              <ActionProgressBar />
              <div className="flex min-h-0 flex-1 gap-4 xl:flex-row flex-col">
                {/* Volet gauche : fenêtre KiCad (canvas) + carte vide */}
                <div className="flex min-h-0 flex-1 flex-col gap-2 rounded-lg border bg-card p-3 sm:p-4">
                  <div className="flex min-h-0 flex-1 items-stretch overflow-hidden rounded border border-gray-700 bg-[#111315]">
                    <PcbCanvas projectId={projectId} />
                  </div>
                  <div
                    data-testid="workflow-left-empty"
                    className="h-40 w-full flex-none resize-y overflow-auto rounded border border-dashed bg-muted/20 p-3 text-xs text-muted-foreground"
                  >
                    Carte vide (à venir) — hauteur réglable (poignée en bas à droite)
                  </div>
                </div>
                {/* Volet droit : assistant séquentiel (Bloc E) */}
                <div
                  data-testid="workflow-right-pane"
                  className="min-h-0 overflow-y-auto rounded-lg border bg-muted/20 p-3 xl:w-1/4 xl:shrink-0"
                >
                  <WorkflowSteps projectId={projectId} />
                </div>
              </div>
            </div>
          </ActionProgressProvider>
        </PcbLiveStateProvider>
      </PcbEditorProvider>
    </div>
  );
}
