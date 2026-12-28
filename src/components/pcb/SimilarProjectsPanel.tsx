'use client';

import * as React from 'react';
import Link from 'next/link';
import { useAppMode } from '@/lib/app-mode';
import { Sparkles } from 'lucide-react';

interface SimilarProject {
  id: string;
  name: string;
  description: string | null;
  score: number;
  match_type?: string;
  matched_signals?: string[];
}

interface SimilarProjectsPanelProps {
  /** Texte issu de la compilation du CDC. */
  query: string;
  /** Projet courant à exclure des résultats. */
  excludeProjectId?: string | null;
  /** Projet courant (pour ouvrir l'atelier d'assemblage). */
  projectId?: string | null;
}

/**
 * S3 — juste après la compilation du CDC, on cherche dans la BDD locale un
 * projet déjà complet. Disponible uniquement en mode Tauri (données locales).
 */
export function SimilarProjectsPanel({
  query,
  excludeProjectId,
  projectId,
}: SimilarProjectsPanelProps) {
  const { isTauri } = useAppMode();
  const [projects, setProjects] = React.useState<SimilarProject[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!isTauri || !query.trim()) return;
    let active = true;

    // Les mises à jour d'état sont différées : un setState synchrone dans un
    // effet déclenche des rendus en cascade (règle react-hooks du projet).
    queueMicrotask(() => {
      if (!active) return;
      setLoading(true);
      setError(null);

      window
        .__TAURI_INTERNALS__!.invoke<SimilarProject[]>('find_reusable_bricks', {
          query: query.trim(),
          excludeProjectId: excludeProjectId ?? undefined,
          limit: 8,
        })
        .then((rows) => {
          if (active) {
            const filtered = excludeProjectId
              ? rows.filter((r) => r.id !== excludeProjectId)
              : rows;
            setProjects(filtered);
          }
        })
        .catch((e: unknown) => {
          if (active) setError(e instanceof Error ? e.message : 'Recherche locale indisponible');
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    });

    return () => {
      active = false;
    };
  }, [isTauri, query, excludeProjectId]);

  if (!isTauri) {
    return (
      <div
        data-testid="similar-projects-tauri-required"
        className="rounded border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800"
      >
        Recherche de projets similaires disponible en mode desktop (BDD locale).
      </div>
    );
  }

  if (!query.trim()) return null;

  const globals = projects.filter((p) => p.match_type === 'similar_global');
  const bricks = projects.filter((p) => p.match_type !== 'similar_global');

  const renderItem = (project: SimilarProject) => (
    <li key={project.id} className="flex items-start justify-between gap-3 text-xs">
      <div>
        <div className="flex items-center gap-2">
          <Link
            href={`/admin/pcb/${project.id}/workflow`}
            className="font-semibold text-blue-700 hover:underline"
          >
            {project.name}
          </Link>
          <span
            className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${project.match_type === 'similar_global' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}
          >
            {project.match_type === 'similar_global' ? 'Similaire' : 'Brique réutilisable'}
          </span>
        </div>
        {project.description && (
          <p className="mt-0.5 line-clamp-2 text-blue-900/70">{project.description}</p>
        )}
        {project.matched_signals && project.matched_signals.length > 0 && (
          <p className="mt-0.5 text-[10px] text-blue-700/80">
            Preuves/signaux: {project.matched_signals.slice(0, 6).join(', ')}
          </p>
        )}
        {projectId && (
          <Link
            href={`/admin/pcb/${projectId}/atelier-assemblage?sourceProjectId=${encodeURIComponent(project.id)}`}
            className="mt-1 inline-block text-[10px] font-medium text-blue-700 hover:underline"
          >
            Ouvrir dans l&apos;atelier d&apos;assemblage →
          </Link>
        )}
      </div>
      <span className="shrink-0 font-mono text-[10px] text-blue-600">
        {project.score.toFixed(2)}
      </span>
    </li>
  );

  return (
    <div
      data-testid="similar-projects"
      className="mt-3 rounded border border-blue-200 bg-blue-50/60 p-3"
    >
      <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-blue-900">
        <Sparkles className="h-3.5 w-3.5" /> Projets similaires / briques réutilisables (atelier)
      </p>
      {loading && <p className="text-xs text-blue-800">Recherche locale…</p>}
      {error && <p className="text-xs text-red-700">{error}</p>}
      {!loading && !error && projects.length === 0 && (
        <p className="text-xs text-blue-800">Aucun projet similaire trouvé.</p>
      )}

      {bricks.length > 0 && (
        <div className="mb-3">
          <p className="mb-1 text-[11px] font-semibold text-amber-900">
            Briques réutilisables (partiel)
          </p>
          <ul className="space-y-1.5">{bricks.map(renderItem)}</ul>
        </div>
      )}
      {globals.length > 0 && (
        <div>
          <p className="mb-1 text-[11px] font-semibold text-emerald-900">
            Projets similaires (global)
          </p>
          <ul className="space-y-1.5">{globals.map(renderItem)}</ul>
        </div>
      )}
    </div>
  );
}
