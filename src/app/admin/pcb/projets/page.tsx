import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import {
  concevoirDepuisDemande,
  supprimerProjetBrouillon,
  purgerProjetsVides,
  purgerBrouillonsAbandonnes,
} from './actions';
import { PageHeader } from '@/components/layout/page-shell';
import { SyncPcbButtons } from '@/components/pcb/SyncPcbButtons';
import { PurgeProjectsButton } from './PurgeProjectsButton';

export const dynamic = 'force-dynamic';

function formatDate(date: Date | string): string {
  const d = date instanceof Date ? date : new Date(date);
  return d.toLocaleDateString('fr-FR');
}

export default async function PcbProjetsPage() {
  console.info('[PCB:PROJETS] Liste des projets reçus chargée');

  const [received, localProjects, emptyCount] = await Promise.all([
    prisma.request.findMany({
      where: { type: 'PCB', status: 'PENDING' },
      orderBy: { createdAt: 'desc' },
      include: { client: { select: { name: true, email: true } } },
    }),
    // Ne pas afficher les projets vides créés par erreur (0 exigence,
    // 0 composant, 0 net) : ils encombrent la liste sans travail réel.
    prisma.pcbProject.findMany({
      where: {
        OR: [{ requirements: { some: {} } }, { components: { some: {} } }, { nets: { some: {} } }],
      },
      orderBy: { updatedAt: 'desc' },
    }),
    prisma.pcbProject.count({
      where: {
        requirements: { none: {} },
        components: { none: {} },
        nets: { none: {} },
      },
    }),
  ]);

  console.info('[PCB:PROJETS] Liste des projets locaux chargée');

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <PageHeader
        index="03"
        eyebrow="Projets"
        title="Projets PCB"
        description="File d’attente des cahiers des charges reçus et projets locaux."
        actions={
          <Link
            href="/admin/pcb"
            className="text-sm font-medium text-forest hover:underline dark:text-emerald-400"
          >
            ← Retour au Studio
          </Link>
        }
      />

      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Synchronisation BDD</h2>
        <SyncPcbButtons />
      </section>

      <section className="rounded-lg border border-amber-300 bg-amber-50 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-amber-900">Nettoyage projets de test</h2>
            <p className="mt-1 text-xs text-amber-800">
              Purge les projets PCB inutiles créés pendant les tests. Les projets avec
              composants/nets ne sont pas supprimés par la purge brouillons.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <PurgeProjectsButton
              label={`Purger vides masqués (${emptyCount})`}
              confirmMessage={`Supprimer ${emptyCount} projet(s) PCB vide(s) (aucune exigence, aucun composant, aucun net) ?`}
              action={purgerProjetsVides}
            />
            <PurgeProjectsButton
              label="Purger brouillons abandonnés"
              confirmMessage="Supprimer les projets PCB brouillons/abandonnés sans composants et sans nets (draft/review/validated/in_progress) ? Cette action est irréversible."
              action={purgerBrouillonsAbandonnes}
              variant="danger"
            />
          </div>
        </div>
      </section>

      {/* Section 1 — Projets reçus */}
      <section className="mb-10">
        <h2 className="mb-3 text-lg font-semibold">
          Projets reçus (non consultés){' '}
          <span className="text-sm font-normal text-muted-foreground">({received.length})</span>
        </h2>
        {received.length === 0 ? (
          <div className="rounded border bg-card p-6 text-center text-sm text-muted-foreground">
            Aucun cahier des charges PCB reçu.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border bg-card">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-muted text-left text-xs text-muted-foreground uppercase">
                <tr>
                  <th className="px-4 py-2">ID</th>
                  <th className="px-4 py-2">Description</th>
                  <th className="px-4 py-2">Client</th>
                  <th className="px-4 py-2">Date</th>
                  <th className="px-4 py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {received.map((r) => (
                  <tr key={r.id} className="border-t hover:bg-background">
                    <td className="px-4 py-2 font-mono text-xs font-bold text-primary">
                      {r.id.slice(0, 8)}
                    </td>
                    <td className="px-4 py-2">{r.partDescription || '—'}</td>
                    <td className="px-4 py-2">{r.client?.name || r.client?.email || '—'}</td>
                    <td className="px-4 py-2 whitespace-nowrap text-muted-foreground">
                      {formatDate(r.createdAt)}
                    </td>
                    <td className="px-4 py-2 text-right">
                      <form action={concevoirDepuisDemande}>
                        <input type="hidden" name="requestId" value={r.id} />
                        <button
                          type="submit"
                          className="rounded-lg bg-tech-primary px-3 py-1 text-xs font-medium text-white transition-opacity hover:opacity-90"
                        >
                          Concevoir
                        </button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Section 2 — Projets locaux */}
      <section>
        <h2 className="mb-3 text-lg font-semibold">
          Projets locaux{' '}
          <span className="text-sm font-normal text-muted-foreground">
            ({localProjects.length})
          </span>
          {emptyCount > 0 && (
            <span className="ml-2 text-xs font-normal text-muted-foreground">
              ({emptyCount} projet{emptyCount > 1 ? 's' : ''} vide{emptyCount > 1 ? 's' : ''} masqué
              {emptyCount > 1 ? 's' : ''})
            </span>
          )}
        </h2>
        {localProjects.length === 0 ? (
          <div className="rounded border bg-card p-6 text-center text-sm text-muted-foreground">
            Aucun projet local en cours.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border bg-card">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-muted text-left text-xs text-muted-foreground uppercase">
                <tr>
                  <th className="px-4 py-2">ID</th>
                  <th className="px-4 py-2">Nom du projet</th>
                  <th className="px-4 py-2">Statut</th>
                  <th className="px-4 py-2">Date</th>
                  <th className="px-4 py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {localProjects.map((p) => (
                  <tr key={p.id} className="border-t hover:bg-background">
                    <td className="px-4 py-2 font-mono text-xs font-bold text-primary">
                      {p.id.slice(0, 8)}
                    </td>
                    <td className="px-4 py-2">{p.name}</td>
                    <td className="px-4 py-2">
                      <span className="rounded bg-muted px-2 py-0.5 text-[11px] font-medium">
                        {p.status}
                      </span>
                    </td>
                    <td className="px-4 py-2 whitespace-nowrap text-muted-foreground">
                      {formatDate(p.updatedAt)}
                    </td>
                    <td className="px-4 py-2 text-right">
                      <div className="flex items-center justify-end gap-3">
                        <Link
                          href={`/admin/pcb/${p.id}/workflow`}
                          className="text-blue-600 hover:underline"
                        >
                          Ouvrir
                        </Link>
                        <form action={supprimerProjetBrouillon}>
                          <input type="hidden" name="projectId" value={p.id} />
                          <button type="submit" className="text-xs text-red-600 hover:underline">
                            Supprimer
                          </button>
                        </form>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
