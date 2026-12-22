import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { prisma } from '@/lib/prisma';
import CompliancePanel from '@/components/pcb/CompliancePanel';
import DesignReviewPanel from '@/components/pcb/DesignReviewPanel';
import BoardDesignComparisonPanel from '@/components/pcb/BoardDesignComparisonPanel';
import ExportButtons from '@/components/pcb/ExportButtons';
import VisualComparisonOverlay from '@/components/pcb/VisualComparisonOverlay';
import { WorkspaceBackButton } from './back-button';
import { KicadFileInput } from './kicad-file-input';
import { PcbCanvas } from '@/components/pcb/PcbCanvas';
import { RequirementInput } from './requirement-input';
import { PcbEditorProvider } from '@/components/pcb/PcbEditorProvider';
import { ProposalsPanel } from '@/components/pcb/ProposalsPanel';
import { PlacementPanel } from '@/components/pcb/PlacementPanel';
import { ComponentSourcingPanel } from '@/components/pcb/ComponentSourcingPanel';
import { CapitalizeButton } from '@/components/pcb/CapitalizeButton';
import { computePriceTotal } from '@/lib/pcb/price-total';
import { analyzeRealState } from '@/lib/pcb/simulation';
import { resolveNetsForAnalysis } from '@/lib/pcb/nets-source';
import { computeWizardState } from '@/lib/pcb/wizard-state';
import { evaluateCdcGate } from '@/lib/pcb/cdc-gate';
import { getDesign } from '@/lib/pcb/design/design-store';
import { getGerber } from '@/lib/pcb/fab/fab-store';
import { computePipelineSteps } from './pipeline-steps';
import { PcbWorkflowBar } from '@/components/pcb/PcbWorkflowBar';
import { BoardHealthBadges } from '@/components/pcb/BoardHealthBadges';
import { LlmProvidersHealth } from '@/components/pcb/LlmProvidersHealth';
import { PcbCostBadge } from '@/components/pcb/PcbCostBadge';
import { ActionProgressProvider, ActionProgressBar } from '@/components/pcb/ActionProgressProvider';
import { PcbLiveStateProvider } from '@/components/pcb/PcbLiveStateProvider';

// Page layout PCB historique GELÉE (2026-12-12) : conservée telle quelle, sans suppression.
// Les évolutions du workflow (Bloc E) se développent dans ./workflow/page.tsx.
export const dynamic = 'force-dynamic';

export default async function PcbProjectPage({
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

  // Gating séquentiel : aucun accès au layout sans CDC complété et validé.
  const cdcGate = evaluateCdcGate({
    status: project.status,
    requirements: project.requirements,
  });
  if (!cdcGate.ready) {
    redirect(`/admin/pcb/${projectId}/cahier-des-charges?cdc=incomplete`);
  }

  const clientRequest = project.requestId
    ? await prisma.request.findUnique({
        where: { id: project.requestId },
        select: { partFunction: true },
      })
    : null;

  // Source de vérité unique : BDD + plateau, partagée avec l'endpoint polling.
  const wizardState = await computeWizardState(projectId);
  if (!wizardState) {
    return <div className="p-6 text-red-600">Projet introuvable : {projectId}</div>;
  }
  const { boardWidthMm, boardHeightMm } = wizardState;

  // D10 — états DESIGN1 / GERBER1 lus côté serveur (pas de fetch client).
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

  // V39.1 — coût estimé (PcbComponent sans `quantity` → quantité = 1)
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

  const priceTotal = computePriceTotal(
    priceLines.map((c) => ({ reference: c.reference, catalogId: c.catalogId })),
    catalogPrices,
  );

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

  const criticalCount = complianceResult.violations.filter((v) => v.severity === 'CRITICAL').length;

  // P10 — Branchement des données CAO (champ `cadFileUrl` désormais officiel).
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

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-background">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-3 py-2 sm:px-4">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 sm:gap-3">
          <WorkspaceBackButton />
          <Link
            href={`/admin/pcb/${projectId}/workflow`}
            data-testid="open-new-workflow-link"
            className="rounded border border-border px-3 py-2 text-sm text-foreground hover:bg-muted"
          >
            Ouvrir le nouveau workflow
          </Link>
          <KicadFileInput
            key={project.kicadFilePath ?? 'no-file'}
            projectId={projectId}
            current={project.kicadFilePath}
          />
          <div className="min-w-0">
            <h1 className="truncate text-lg leading-tight font-bold text-foreground">
              {project.name}
            </h1>
            <p className="truncate text-xs text-muted-foreground">
              ID: {projectId} • {project.components.length} composants • {project.nets.length}{' '}
              réseaux
            </p>
          </div>
        </div>
        <span
          className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${
            complianceResult.pending
              ? 'bg-muted text-muted-foreground'
              : complianceResult.isCompliant
                ? 'bg-green-100 text-green-800'
                : 'bg-red-100 text-red-800'
          }`}
        >
          {complianceResult.pending
            ? 'PAS ENCORE ANALYSÉ'
            : complianceResult.isCompliant
              ? 'CONFORME'
              : `${criticalCount} CRITIQUE(S)`}
        </span>
      </div>

      <div className="border-b border-border px-3 py-2 sm:px-4 space-y-2">
        <BoardHealthBadges projectId={projectId} />
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2 sm:px-4">
        <Link
          href={`/admin/pcb/${projectId}/design`}
          title="Étape 3 — Conception (DESIGN1)"
          className="rounded border border-border px-3 py-2 text-sm text-foreground hover:bg-muted"
        >
          Étape 3 — Conception (DESIGN1)
        </Link>
        <Link
          href={`/admin/pcb/${projectId}/fab`}
          title="Étape 4 — Pose / Routage (GERBER1)"
          className="rounded border border-border px-3 py-2 text-sm text-foreground hover:bg-muted"
        >
          Étape 4 — Pose / Routage (GERBER1)
        </Link>
      </div>

      <PcbEditorProvider>
        <PcbLiveStateProvider
          projectId={projectId}
          initial={wizardState}
          catalogPrices={catalogPrices}
          initialBom={priceTotal}
        >
          <ActionProgressProvider>
            <div className="border-b border-border px-3 py-2 sm:px-4">
              <PcbWorkflowBar pipelineSteps={pipelineSteps} />
            </div>
            <div className="flex flex-1 flex-col gap-4 overflow-hidden p-3 sm:p-4 xl:flex-row">
              {/* Colonne gauche : Layout PCB */}
              <div className="flex min-h-0 flex-1 flex-col overflow-y-auto rounded-lg border bg-card p-4 sm:p-6">
                <ActionProgressBar />
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="font-semibold text-foreground">Layout PCB</h2>
                  <PcbCostBadge />
                </div>
                <div className="flex flex-1 items-stretch">
                  <PcbCanvas projectId={projectId} wizard={{ projectId }} />
                </div>
                <div className="mt-2">
                  <LlmProvidersHealth />
                </div>
              </div>

              {/* Colonne droite : panneaux d'analyse (défilement indépendant) */}
              <div className="min-h-0 space-y-4 overflow-y-auto xl:w-[400px] xl:shrink-0">
                {/* Ordre = démarche de conception : CDC -> propositions -> sourcing
                (nets/placement/routage) -> placement manuel -> revue -> contrôles
                -> visualisation -> fabrication -> audit magasin (tâche support). */}

                {/* Étape 1 — Cahier des charges */}
                <div id="card-cdc">
                  <RequirementInput
                    projectId={projectId}
                    partFunction={clientRequest?.partFunction}
                    kicadFilePath={project.kicadFilePath}
                  />
                </div>

                {/* Étape 2 — Propositions IA à examiner */}
                <div id="card-proposals">
                  <ProposalsPanel projectId={projectId} proposals={serializedProposals} />
                </div>

                {/* Étape 3 — Sourcing : netlist, placement optimisé, routage */}
                <div id="card-sourcing">
                  <ComponentSourcingPanel projectId={projectId} cdcValidated={cdcGate.ready} />
                </div>

                {/* Étape 4 — Placement manuel / ajustements */}
                <div id="card-placement">
                  <PlacementPanel
                    projectId={projectId}
                    boardWidthMm={boardWidthMm}
                    boardHeightMm={boardHeightMm}
                  />
                </div>

                {/* Étape 5 — Revue de conception */}
                <div id="card-review">
                  <DesignReviewPanel projectId={projectId} />
                </div>

                <div id="card-board-comparison" className="overflow-hidden rounded-lg border bg-card">
                  <div className="border-b bg-background p-3 text-sm font-semibold text-muted-foreground">
                    Comparaison board ↔ DESIGN1
                  </div>
                  <div className="p-4">
                    <BoardDesignComparisonPanel projectId={projectId} />
                  </div>
                </div>

                <CapitalizeButton projectId={projectId} />

                {/* Étape 6 — Conformité physique */}
                <div className="overflow-hidden rounded-lg border bg-card">
                  <div className="border-b bg-background p-3 text-sm font-semibold text-muted-foreground">
                    Conformité Physique
                  </div>
                  <div className="p-4">
                    <CompliancePanel projectId={projectId} initialResult={complianceResult} />
                  </div>
                </div>

                {/* Étape 7 — Visualisation */}
                <div className="overflow-hidden rounded-lg border bg-card">
                  <div className="border-b bg-background p-3 text-sm font-semibold text-muted-foreground">
                    Visualisation
                  </div>
                  <div className="p-4">
                    <VisualComparisonOverlay projectId={projectId} layers={comparisonLayers} />
                  </div>
                </div>

                {/* Étape 8 — Fabrication */}
                <div className="overflow-hidden rounded-lg border bg-card">
                  <div className="border-b bg-background p-3 text-sm font-semibold text-muted-foreground">
                    Fabrication
                  </div>
                  <div className="p-4">
                    <ExportButtons
                      projectId={projectId}
                      components={project.components.map((c) => ({
                        id: c.id,
                        refDes: c.reference,
                        mpn: c.catalogId ?? undefined,
                        description: c.name,
                        footprint: c.footprint ?? undefined,
                      }))}
                    />
                  </div>
                </div>

                {/* Tâche support — Audit du magasin */}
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
              </div>
            </div>
          </ActionProgressProvider>
        </PcbLiveStateProvider>
      </PcbEditorProvider>
    </div>
  );
}
