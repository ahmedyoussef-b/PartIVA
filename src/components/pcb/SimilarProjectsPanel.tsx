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
}

interface SimilarProjectsPanelProps {
  /** Texte issu de la compilation du CDC. */
  query: string;
}

/**
 * S3 — juste après la compilation du CDC, on cherche dans la BDD locale un
 * projet déjà complet. Disponible uniquement en mode Tauri (données locales).
 */
export function SimilarProjectsPanel({ query }: SimilarProjectsPanelProps) {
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
        .__TAURI_INTERNALS__!.invoke<SimilarProject[]>('find_similar_projects', {
          query: query.trim(),
          limit: 5,
        })
        .then((rows) => {
          if (active) setProjects(rows);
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
  }, [isTauri, query]);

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

  return (
    <div
      data-testid="similar-projects"
      className="mt-3 rounded border border-blue-200 bg-blue-50/60 p-3"
    >
      <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-blue-900">
        <Sparkles className="h-3.5 w-3.5" />
        Projets similaires déjà présents dans l&apos;atelier
      </p>
      {loading && <p className="text-xs text-blue-800">Recherche locale…</p>}
      {error && <p className="text-xs text-red-700">{error}</p>}
      {!loading && !error && projects.length === 0 && (
        <p className="text-xs text-blue-800">Aucun projet similaire trouvé.</p>
      )}
      <ul className="space-y-1.5">
        {projects.map((project) => (
          <li key={project.id} className="flex items-start justify-between gap-3 text-xs">
            <div>
              <Link
                href={`/admin/pcb/${project.id}`}
                className="font-semibold text-blue-700 hover:underline"
              >
                {project.name}
              </Link>
              {project.description && (
                <p className="mt-0.5 line-clamp-2 text-blue-900/70">{project.description}</p>
              )}
            </div>
            <span className="shrink-0 font-mono text-[10px] text-blue-600">
              {project.score.toFixed(2)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
