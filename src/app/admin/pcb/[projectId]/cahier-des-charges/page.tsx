import Link from 'next/link';
import { ArrowLeft, FileText, Image as ImageIcon, Paperclip } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { AnalyzeButton } from './analyze-button';
import { assessCdcQuality } from '@/lib/pcb/cdc-quality';
import { RequirementValueEditor } from '@/components/pcb/RequirementValueEditor';
import { hashKey } from '@/lib/utils/llm-guard';
import { CDC_CATEGORIES, evaluateCdcCompleteness, evaluateCdcGate } from '@/lib/pcb/cdc-gate';
import { CdcGateActions } from './cdc-gate-actions';
import { CdcCompletionActions } from './cdc-completion-actions';

export const dynamic = 'force-dynamic';

const URGENCY_LABELS: Record<string, string> = {
  LOW: 'Basse',
  MEDIUM: 'Moyenne',
  HIGH: 'Haute',
  URGENT: 'Urgente',
};

const CATEGORY_LABELS: Record<string, string> = {
  usage: 'Usage',
  function: 'Fonction',
  processing: 'Traitement',
  mechanical: 'Mécanique',
  manufacturing: 'Fabrication',
  quality: 'Qualité',
};

function formatDate(date: Date | undefined | null) {
  if (!date) return '—';
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function Row({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="flex flex-col gap-0.5 py-1.5 sm:flex-row sm:gap-4">
      <dt className="w-44 shrink-0 text-xs font-semibold text-muted-foreground">{label}</dt>
      <dd className="text-sm whitespace-pre-wrap text-foreground">{value?.trim() || '—'}</dd>
    </div>
  );
}

export default async function CahierDesChargesPage({
  params,
  searchParams,
}: {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<{ cdc?: string }>;
}) {
  const { projectId } = await params;
  const { cdc: cdcRedirect } = await searchParams;

  const project = await prisma.pcbProject.findUnique({
    where: { id: projectId },
    include: { requirements: true },
  });

  if (!project) {
    return <div className="p-6 text-red-600">Projet introuvable : {projectId}</div>;
  }

  const request = project.requestId
    ? await prisma.request.findUnique({
        where: { id: project.requestId },
        include: { client: true },
      })
    : null;

  const photos = Array.isArray(request?.photos) ? (request?.photos as unknown as string[]) : [];

  // Carte 1 : première compilation IA (figée), repli sur le dernier texte
  // validé pour les projets créés avant l'ajout du champ.
  const generalIdeaText = project.initialDescription?.trim() || project.description?.trim();

  // Une analyse est "à jour" si des exigences existent et que l'empreinte du
  // CDC n'a pas changé depuis. Le bouton disparaît alors définitivement (y
  // compris après un retour depuis le Layout PCB, la page étant force-dynamic).
  const cdcText = request?.partDescription?.trim() || project.description?.trim() || '';
  const analysisDone =
    project.requirements.length > 0 && !!project.cdcHash && project.cdcHash === hashKey(cdcText);

  const quality = assessCdcQuality(
    project.requirements.map((r) => ({
      category: r.category,
      key: r.key,
      value: r.value,
      source: r.source,
      status: r.status,
    })),
  );

  const gate = evaluateCdcGate({ status: project.status, requirements: project.requirements });
  const completeness = evaluateCdcCompleteness(project.requirements);
  const unconfirmed = project.requirements.filter((r) => r.status !== 'confirmed').length;
  const missingCategories = CDC_CATEGORIES.filter(
    (c) => !project.requirements.some((r) => r.category === c),
  );
  const canFinalize =
    project.status !== 'requirements_validated' &&
    project.requirements.length > 0 &&
    completeness.ready;

  const requirementsByCategory = project.requirements.reduce(
    (acc, requirement) => {
      const key = requirement.category || 'autre';
      const list = acc[key] ?? [];
      list.push(requirement);
      acc[key] = list;
      return acc;
    },
    {} as Record<string, typeof project.requirements>,
  );

  return (
    <div className="flex w-full flex-col bg-background">
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-2">
        <div className="flex items-center gap-3">
          <Link
            href={`/admin/pcb/${projectId}`}
            className="inline-flex items-center gap-1.5 rounded border border-input px-3 py-1.5 text-sm font-medium text-muted-foreground hover:bg-muted"
          >
            <ArrowLeft className="h-4 w-4" />
            Retour à l&apos;atelier
          </Link>
          <div>
            <h1 className="text-lg leading-tight font-bold text-foreground">Cahier des charges</h1>
            <p className="text-xs text-muted-foreground">
              {project.name} · ID: {projectId}
              {project.status === 'requirements_validated' && (
                <span className="ml-2 rounded bg-green-100 px-1.5 py-0.5 text-[10px] font-semibold text-green-700">
                  Phase pré-implantation validée
                </span>
              )}
            </p>
          </div>
        </div>
        <div className="flex flex-col items-end gap-2">
          {analysisDone && project.status === 'requirements_validated' ? (
            <span className="rounded border border-green-200 bg-green-50 px-2 py-1 text-xs font-semibold text-green-700">
              ✓ Analyse effectuée · {project.requirements.length} exigence(s)
            </span>
          ) : (
            <AnalyzeButton projectId={projectId} hasExisting={project.requirements.length > 0} />
          )}
          <CdcGateActions
            projectId={projectId}
            ready={gate.ready}
            reason={gate.reason}
            missing={gate.missing}
            canFinalize={canFinalize}
            redirected={cdcRedirect === 'incomplete'}
          />
        </div>
      </div>

      <div className="border-b p-3">
        <CdcCompletionActions
          projectId={projectId}
          unconfirmed={unconfirmed}
          categories={CDC_CATEGORIES}
          missingCategories={missingCategories}
        />
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {!request && !generalIdeaText && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            Aucune demande client n&apos;est rattachée à ce projet. Le cahier des charges est vide.
          </div>
        )}

        {!request && generalIdeaText && (
          <section className="overflow-hidden rounded-lg border border-border">
            <div className="flex items-center gap-2 border-b bg-background p-3 text-sm font-semibold text-muted-foreground">
              <FileText className="h-4 w-4" />
              Idée générale (projet interne)
            </div>
            <div className="p-4 text-sm whitespace-pre-wrap text-foreground">{generalIdeaText}</div>
          </section>
        )}

        {request && (
          <section className="overflow-hidden rounded-lg border border-border">
            <div className="flex items-center gap-2 border-b bg-background p-3 text-sm font-semibold text-muted-foreground">
              <FileText className="h-4 w-4" />
              Demande client
            </div>
            <dl className="divide-y divide-gray-100 px-4 py-2">
              <Row label="Description du projet" value={request.partDescription} />
              <Row label="Fonction principale" value={request.partFunction} />
              <Row label="Matériau / support" value={request.suspectedMaterial} />
              <Row label="Quantité" value={String(request.quantity)} />
              <Row label="Urgence" value={URGENCY_LABELS[request.urgency] ?? request.urgency} />
              <Row label="Statut de la demande" value={request.status} />
              <Row
                label="Client"
                value={request.client ? (request.client.name ?? request.client.email) : '—'}
              />
              <Row label="Reçue le" value={formatDate(request.createdAt)} />
            </dl>
          </section>
        )}

        {request && (
          <section className="overflow-hidden rounded-lg border border-border">
            <div className="flex items-center gap-2 border-b bg-background p-3 text-sm font-semibold text-muted-foreground">
              <Paperclip className="h-4 w-4" />
              Fichiers transmis
            </div>
            <div className="p-4">
              {photos.length === 0 && (
                <p className="text-sm text-muted-foreground">Aucun fichier transmis.</p>
              )}

              {photos.length > 0 && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                  {photos.map((url, index) => (
                    <a
                      key={`${url}-${index}`}
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="group relative block aspect-square overflow-hidden rounded border bg-muted"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={url}
                        alt={`Photo ${index + 1} du cahier des charges`}
                        className="h-full w-full object-cover transition-transform group-hover:scale-105"
                      />
                      <span className="absolute right-1 bottom-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] text-white">
                        <ImageIcon className="mr-1 inline h-3 w-3" />
                        {index + 1}
                      </span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        <section className="overflow-hidden rounded-lg border border-border">
          <div className="border-b bg-background p-3 text-sm font-semibold text-muted-foreground">
            Synchronisation Web / Desktop
          </div>
          <div className="space-y-2 p-4 text-sm">
            <p className="text-muted-foreground">
              Le mode web est limité aux étapes 1-2 (CDC / Compilation). Les étapes 3-4 (Conception / Routage / Gerber) nécessitent le mode desktop (Tauri + KiCad/Freerouting).
            </p>
            <div className="flex flex-wrap gap-2">
              <a
                href={`/api/pcb/projects/${projectId}/sync`}
                className="inline-flex items-center rounded border border-input px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted"
              >
                Télécharger le package sync (JSON)
              </a>
              <span className="text-xs text-muted-foreground self-center">
                Le desktop peut importer ce package via GET /api/pcb/projects/[id]/sync puis renvoyer DESIGN1/GERBER1 via POST.
              </span>
            </div>
          </div>
        </section>

        <section className="overflow-hidden rounded-lg border border-border">
          <div className="border-b bg-background p-3 text-sm font-semibold text-muted-foreground">
            Qualité du CDC
          </div>
          <div className="space-y-2 p-4 text-xs">
            <p>
              Complétude :{' '}
              <span className="font-semibold">
                {Math.round(quality.completeness.score * 100)} %
              </span>{' '}
              <span className="text-muted-foreground">
                ({quality.completeness.covered.length}/6 catégories)
              </span>
            </p>

            {quality.completeness.missing.length > 0 && (
              <div className="flex flex-wrap items-center gap-1">
                <span className="text-muted-foreground">Manquantes :</span>
                {quality.completeness.missing.map((cat) => (
                  <span
                    key={cat}
                    className="rounded border px-1.5 py-0.5 text-[10px] text-muted-foreground"
                  >
                    {CATEGORY_LABELS[cat] ?? cat}
                  </span>
                ))}
              </div>
            )}

            {quality.conflicts.length === 0 ? (
              <p className="text-muted-foreground">Aucune incohérence détectée.</p>
            ) : (
              <ul className="space-y-0.5 text-red-700">
                {quality.conflicts.slice(0, 5).map((c) => (
                  <li key={`${c.key}-${c.reason}`}>
                    {c.key} : {c.entries.map((e) => e.value).join(' vs ')} (
                    {c.reason === 'values-diverge' ? 'valeurs divergentes' : 'unités incompatibles'}
                    )
                  </li>
                ))}
                {quality.conflicts.length > 5 && <li>…</li>}
              </ul>
            )}

            <p className="text-muted-foreground">
              {quality.unsourced} exigence(s) sans source · {quality.toVerify} à vérifier
            </p>
            {quality.toVerify === 0 && quality.unsourced === 0 && (
              <p className="rounded border border-green-200 bg-green-50 p-2 text-xs font-semibold text-green-700">
                ✓ 100 % des exigences validées manuellement
              </p>
            )}
          </div>
        </section>

        <section className="overflow-hidden rounded-lg border border-border">
          <div className="border-b bg-background p-3 text-sm font-semibold text-muted-foreground">
            Compilation technique
          </div>
          <div className="p-4">
            {project.requirements.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Aucun champ technique renseigné pour l&apos;instant.
              </p>
            ) : (
              <div className="space-y-4">
                {Object.entries(requirementsByCategory).map(([category, items]) => (
                  <div key={category}>
                    <h3 className="mb-2 text-xs font-bold tracking-wide text-muted-foreground uppercase">
                      {CATEGORY_LABELS[category] ?? category}
                    </h3>
                    <dl className="divide-y divide-gray-100">
                      {items.map((requirement) => (
                        <div
                          key={requirement.id}
                          className="flex flex-col gap-0.5 py-1.5 sm:flex-row"
                        >
                          <dt className="w-56 shrink-0 text-xs font-semibold text-muted-foreground">
                            <span className="inline-flex items-center gap-1.5">
                              {requirement.key}
                              {requirement.status === 'to_verify' && (
                                <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-700">
                                  à vérifier
                                </span>
                              )}
                            </span>
                          </dt>
                          <RequirementValueEditor
                            projectId={projectId}
                            requirement={{
                              id: requirement.id,
                              key: requirement.key,
                              value: requirement.value,
                              source: requirement.source,
                              status: requirement.status,
                            }}
                          />
                          <span className="text-[10px] text-muted-foreground">
                            {requirement.status}
                          </span>
                        </div>
                      ))}
                    </dl>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
