import Link from 'next/link';
import { redirect } from 'next/navigation';
import { computePriceTotal } from '@/lib/pcb/price-total';
import { computeWizardState } from '@/lib/pcb/wizard-state';
import { evaluateCdcGate } from '@/lib/pcb/cdc-gate';
import { analyzeRealState } from '@/lib/pcb/simulation';
import { resolveNetsForAnalysis } from '@/lib/pcb/nets-source';
import { prisma } from '@/lib/prisma';
import { getDesign } from '@/lib/pcb/design/design-store';
import { getGerber } from '@/lib/pcb/fab/fab-store';
import { computePipelineSteps } from '../pipeline-steps';
import { PcbWorkflowBar } from '@/components/pcb/PcbWorkflowBar';
import { Button } from '@/components/ui/button';
import { BoardHealthBadges } from '@/components/pcb/BoardHealthBadges';
import { CapitalizeButton } from '@/components/pcb/CapitalizeButton';
import { LlmProvidersHealth } from '@/components/pcb/LlmProvidersHealth';
import { PcbCostBadge } from '@/components/pcb/PcbCostBadge';
import { PcbEditorProvider } from '@/components/pcb/PcbEditorProvider';
import { PcbLiveStateProvider } from '@/components/pcb/PcbLiveStateProvider';
import { ActionProgressProvider, ActionProgressBar } from '@/components/pcb/ActionProgressProvider';
import { PcbCanvas } from '@/components/pcb/PcbCanvas';
import { WorkflowCostCounter } from '@/components/pcb/WorkflowCostCounter';
import BoardDesignComparisonPanel from '@/components/pcb/BoardDesignComparisonPanel';
import CompliancePanel from '@/components/pcb/CompliancePanel';
import DesignReviewPanel from '@/components/pcb/DesignReviewPanel';
import VisualComparisonOverlay from '@/components/pcb/VisualComparisonOverlay';
import ExportButtons from '@/components/pcb/ExportButtons';
import { ProposalsPanel } from '@/components/pcb/ProposalsPanel';
import { PlacementPanel } from '@/components/pcb/PlacementPanel';
import { LegacySourcingPanel } from './legacy-sourcing-panel';
import { EnsureBoard } from './ensure-board';
import { WorkflowSteps } from './workflow-steps';
import { WorkflowPreview } from './workflow-preview';
import { VerticalSplit } from './vertical-split';
import { FloatingConsoleDock } from './floating-console';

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
  const project = await prisma.pcbProject.findUnique({
    where: { id: projectId },
    include: {
      components: true,
      nets: true,
      requirements: true,
    },
  });
  if (!project) {
    return <div className="p-6 text-red-600">Projet introuvable : {projectId}</div>;
  }

  // Gating CDC aligné sur le layout historique : pas d'accès workflow sans CDC complet/validé.
  const cdcGate = evaluateCdcGate({
    status: project.status,
    requirements: project.requirements,
  });
  if (!cdcGate.ready) {
    redirect(`/admin/pcb/${projectId}/cahier-des-charges?cdc=incomplete`);
  }

  const wizardState = await computeWizardState(projectId);
  if (!wizardState) {
    return <div className="p-6 text-red-600">Projet introuvable : {projectId}</div>;
  }
  const cdcText = project.description ?? project.initialDescription ?? '';

  // D10: etats DESIGN1 / GERBER1 pour la barre pipeline (Lot 7c).
  const [design, gerber] = await Promise.all([getDesign(projectId), getGerber(projectId)]);
  const pipelineSteps = computePipelineSteps({
    cdcReady: cdcGate.ready,
    cdcMissing: cdcGate.missing,
    requirementsValidated: project.status === 'requirements_validated',
    requirementsCount: project.requirements.length,
    design,
    gerber,
    projectId,
  });

  // Données serveur fondation (Lot 2) : BOM/coût pour PcbLiveStateProvider.
  const priceLines = await prisma.pcbComponent.findMany({
    where: { projectId },
    select: { reference: true, catalogId: true },
  });

  const priceCatalogIds = priceLines
    .map((c) => c.catalogId)
    .filter((value): value is string => Boolean(value));

  const pricedCatalogs =
    priceCatalogIds.length > 0
      ? await prisma.componentCatalog.findMany({
          where: { id: { in: priceCatalogIds } },
          select: {
            id: true,
            prices: {
              orderBy: { updatedAt: 'desc' },
              take: 1,
              select: { price: true, currency: true },
            },
          },
        })
      : [];

  const catalogPrices = pricedCatalogs.map((c) => ({
    catalogId: c.id,
    unitPrice: c.prices[0]?.price ?? null,
    currency: c.prices[0]?.currency ?? undefined,
  }));

  const initialBom = computePriceTotal(
    priceLines.map((c) => ({ reference: c.reference, catalogId: c.catalogId })),
    catalogPrices,
  );

  // Données serveur Lot 4 : conformité + comparaison visuelle.
  const analysisNets = await resolveNetsForAnalysis({
    nets: project.nets.map((n) => ({ name: n.name, pins: n.pins })),
    kicadFilePath: project.kicadFilePath,
  });
  const complianceResult = await analyzeRealState(
    project.components.map((c) => ({
      id: c.reference,
      footprint: c.footprint ?? undefined,
    })),
    analysisNets,
  );

  const cadFileUrl = project.cadFileUrl ?? undefined;
  const comparisonLayers = cadFileUrl
    ? [
        {
          url: cadFileUrl,
          name: project.cadFileName ?? undefined,
          mode: 'original' as const,
          color: '#3B82F6',
        },
      ]
    : undefined;

  // Données serveur Lot 5 : export/fabrication.
  const exportComponents = project.components.map((c) => ({
    id: c.id,
    refDes: c.reference,
    mpn: c.catalogId ?? undefined,
    description: c.name,
    footprint: c.footprint ?? undefined,
  }));

  // Données serveur Lot 6a : propositions DB legacy (coexistence contrôlée D2/D6).
  const pendingProposals = await prisma.pcbProposal.findMany({
    where: { projectId, status: 'pending' },
    orderBy: { createdAt: 'asc' },
  });
  const serializedProposals = pendingProposals.map((p) => ({
    id: p.id,
    action: p.action,
    target: p.target,
    payload: p.payload,
    reason: p.reason,
    status: p.status,
  }));

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-background">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-3 py-2 sm:px-4">
        <h1 className="truncate text-lg leading-tight font-bold text-foreground">
          Layout PCB 1 (nouveau workflow)
        </h1>
        <div className="flex flex-wrap items-center gap-3">
          <WorkflowCostCounter projectId={projectId} />
          <FloatingConsoleDock />
          <Link
            href={`/admin/pcb/${projectId}`}
            className="rounded border border-border px-3 py-2 text-sm text-foreground hover:bg-muted"
          >
            Ouvrir le layout historique
          </Link>
        </div>
      </div>
      <div className="border-b border-border px-3 py-2 sm:px-4">
        <BoardHealthBadges projectId={projectId} />
      </div>

      <PcbEditorProvider>
        <PcbLiveStateProvider
          projectId={projectId}
          initial={wizardState}
          catalogPrices={catalogPrices}
          initialBom={initialBom}
        >
          <ActionProgressProvider>
            <EnsureBoard projectId={projectId} />
            <div className="border-b border-border px-1 pt-1 pb-2">
              <PcbWorkflowBar pipelineSteps={pipelineSteps} />
            </div>
            <div className="flex min-h-0 flex-1 flex-col p-3 sm:p-4">
              <ActionProgressBar />
              <div className="flex min-h-0 flex-1 flex-col gap-4 xl:flex-row">
                {/* Volet gauche : fenêtre KiCad + carte vide, séparateur déplaçable */}
                <div className="flex min-h-0 flex-1 flex-col rounded-lg border bg-card p-3 sm:p-4">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <h2 className="font-semibold text-foreground">Layout PCB</h2>
                    <PcbCostBadge />
                  </div>
                  <VerticalSplit
                    top={
                      wizardState.componentsCount > 0 ? (
                        <PcbCanvas projectId={projectId} />
                      ) : (
                        <div
                          data-testid="workflow-canvas-empty"
                          className="flex h-full w-full items-center justify-center text-xs text-muted-foreground"
                        >
                          Fenêtre KiCad vide (aucun composant généré)
                        </div>
                      )
                    }
                    bottom={
                      <div data-testid="workflow-left-empty" className="h-full w-full">
                        <WorkflowPreview projectId={projectId} cdcText={cdcText} />
                      </div>
                    }
                  />
                  <div className="mt-2">
                    <LlmProvidersHealth />
                  </div>
                </div>
                {/* Volet droit : assistant séquentiel (Bloc E) */}
                <div
                  data-testid="workflow-right-pane"
                  className="min-h-0 space-y-3 overflow-y-auto rounded-lg border bg-muted/20 p-3 xl:w-1/4 xl:shrink-0"
                >
                  <WorkflowSteps projectId={projectId} />

                  <div className="space-y-2 rounded-lg border border-dashed border-border bg-background/60 p-2">
                    <div className="px-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                      Outils avancés (legacy)
                    </div>
                    <div className="px-1 text-[11px] text-muted-foreground">
                      Propositions DB (legacy) — distinctes des propositions MGF du workflow.
                    </div>
                    <ProposalsPanel projectId={projectId} proposals={serializedProposals} />
                    <div className="pt-1">
                      <div className="px-1 pb-2 text-[11px] text-muted-foreground">
                        Placement manuel (avancé) - distinct du flux MGF de placement.
                      </div>
                      <PlacementPanel
                        projectId={projectId}
                        boardWidthMm={wizardState.boardWidthMm}
                        boardHeightMm={wizardState.boardHeightMm}
                      />
                    </div>
                    <div className="pt-1">
                      <div className="px-1 pb-2 text-[11px] text-muted-foreground">
                        Sourcing & Routage (legacy) - panneau historique complet (avanc?).
                      </div>
                      <LegacySourcingPanel projectId={projectId} cdcValidated={cdcGate.ready} />
                    </div>
                  </div>

                  <CapitalizeButton projectId={projectId} />
                  <div className="overflow-hidden rounded-lg border bg-card">
                    <div className="border-b bg-background p-3 text-sm font-semibold text-muted-foreground">
                      Approvisionnement
                    </div>
                    <div className="p-4">
                      <Link href={`/admin/pcb/${projectId}/magasin`}>
                        <Button variant="outline" size="sm" className="w-full">
                          Ouvrir l&apos;audit complet du magasin
                        </Button>
                      </Link>
                    </div>
                  </div>

                  <div id="workflow-card-review">
                    <DesignReviewPanel projectId={projectId} />
                  </div>

                  <div className="overflow-hidden rounded-lg border bg-card">
                    <div className="border-b bg-background p-3 text-sm font-semibold text-muted-foreground">
                      Comparaison board — DESIGN1
                    </div>
                    <div className="p-4">
                      <BoardDesignComparisonPanel projectId={projectId} />
                    </div>
                  </div>

                  <div className="overflow-hidden rounded-lg border bg-card">
                    <div className="border-b bg-background p-3 text-sm font-semibold text-muted-foreground">
                      Conformité Physique
                    </div>
                    <div className="p-4">
                      <CompliancePanel projectId={projectId} initialResult={complianceResult} />
                    </div>
                  </div>

                  <div className="overflow-hidden rounded-lg border bg-card">
                    <div className="border-b bg-background p-3 text-sm font-semibold text-muted-foreground">
                      Visualisation
                    </div>
                    <div className="p-4">
                      <VisualComparisonOverlay projectId={projectId} layers={comparisonLayers} />
                    </div>
                  </div>

                  <div className="overflow-hidden rounded-lg border bg-card">
                    <div className="border-b bg-background p-3 text-sm font-semibold text-muted-foreground">
                      Fabrication
                    </div>
                    <div className="p-4">
                      <ExportButtons projectId={projectId} components={exportComponents} />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </ActionProgressProvider>
        </PcbLiveStateProvider>
      </PcbEditorProvider>
    </div>
  );
}
