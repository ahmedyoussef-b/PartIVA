'use client';

import { useEffect, useState } from 'react';
import { Download, Monitor, Trash2, Star, Crown, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { isTauriEnvironment } from '@/lib/app-mode';
import { PageHeader } from '@/components/layout/page-shell';

type Installer = {
  id: string;
  version: string;
  os: string;
  fileType: string;
  fileUrl: string;
  fileSize: number;
  isLatest: boolean;
};
type Build = {
  id: string;
  version: string;
  os: string;
  format?: string;
  fileType?: string;
  downloadUrl?: string;
  fileUrl?: string;
  size?: number;
  fileSize?: number;
  isLatest?: boolean;
};

function detectDeviceOs(): string | null {
  if (typeof navigator === 'undefined') return null;
  const ua = navigator.userAgent.toLowerCase();
  const platform = (
    navigator as Navigator & { userAgentData?: { platform?: string } }
  ).userAgentData?.platform?.toLowerCase();
  const detected = platform || ua;
  return detected.includes('mac') ? 'macos' : detected.includes('linux') ? 'linux' : 'windows';
}

export default function DesktopDownloadsPage() {
  const [installers, setInstallers] = useState<Installer[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deviceOs] = useState<string | null>(detectDeviceOs);
  const [isTauri] = useState(isTauriEnvironment);
  const [checking, setChecking] = useState(false);
  const [prereqs, setPrereqs] = useState<{
    items: Array<{ id: string; label: string; ok: boolean; required: boolean; detail: string }>;
    ready: boolean;
    missing: string[];
  } | null>(null);

  const checkDevice = async () => {
    if (checking) return;
    setChecking(true);
    try {
      const res = await fetch('/api/pcb/prerequisites', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok || data.error)
        throw new Error(data.message || data.error || `Erreur ${res.status}`);
      setPrereqs(data);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Diagnostic impossible');
    } finally {
      setChecking(false);
    }
  };

  const load = () => {
    const apiUrl = process.env.NEXT_PUBLIC_APP_URL
      ? `${process.env.NEXT_PUBLIC_APP_URL}/api/desktop-builds`
      : '/api/desktop-builds';

    fetch(apiUrl)
      .then((res) => res.json())
      .then((data) => {
        const builds = data.builds || [];
        setInstallers(
          builds.map((b: Build) => ({
            id: b.id,
            version: b.version,
            os: b.os,
            fileType: b.format ?? b.fileType ?? '',
            fileUrl: b.downloadUrl ?? b.fileUrl ?? '',
            fileSize: b.size ?? b.fileSize ?? 0,
            isLatest: Boolean(b.isLatest),
          })),
        );
        setLoading(false);
      })
      .catch((err) => {
        console.error('Erreur chargement installateurs:', err);
        setLoading(false);
      });
  };

  useEffect(() => {
    load();
  }, []);

  const handleDelete = async (id: string) => {
    if (!confirm('Supprimer cette version ?')) return;
    setBusyId(id);
    try {
      const res = await fetch(`/api/desktop-builds/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Échec suppression');
      setInstallers((prev) => prev.filter((i) => i.id !== id));
      toast.success('Version supprimée');
    } catch (err) {
      console.error(err);
      toast.error('Erreur lors de la suppression');
    } finally {
      setBusyId(null);
    }
  };

  const handlePublish = async (id: string) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/desktop-builds/${id}/publish`, { method: 'PATCH' });
      if (!res.ok) throw new Error('Échec publication');
      setInstallers((prev) => prev.map((i) => ({ ...i, isLatest: i.id === id })));
      toast.success('Version définie comme officielle');
    } catch (err) {
      console.error(err);
      toast.error('Erreur lors de la publication');
    } finally {
      setBusyId(null);
    }
  };

  const formatSize = (bytes: number) =>
    bytes < 1024 * 1024
      ? `${(bytes / 1024).toFixed(0)} Ko`
      : `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;

  const sorted = [...installers].sort((a, b) => {
    if (!deviceOs) return 0;
    return Number(b.os === deviceOs) - Number(a.os === deviceOs);
  });

  if (loading) return <div>Chargement…</div>;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        index="06"
        eyebrow="Applications"
        title="Téléchargements Desktop"
        description="Installeurs et builds de l’application PartIVA pour le poste atelier."
      />
      <section className="rounded-xl border border-border p-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-foreground">Pré-requis d’installation</h2>
          {isTauri ? (
            <button
              type="button"
              onClick={() => void checkDevice()}
              disabled={checking}
              className="rounded-lg bg-tech-primary px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
            >
              {checking ? 'Vérification…' : 'Vérifier cet appareil'}
            </button>
          ) : (
            <span className="text-xs text-muted-foreground">
              La vérification nécessite PartIVA Desktop — téléchargez l’installateur ci-dessous.
            </span>
          )}
        </div>
        <ul className="grid grid-cols-1 gap-2 text-sm md:grid-cols-2">
          <li className="rounded border p-2">
            <strong>Windows 10/11 x64</strong> — obligatoire
          </li>
          <li className="rounded border p-2">
            <strong>WebView2 Runtime</strong> — obligatoire (téléchargé par l’installateur si
            absent)
          </li>
          <li className="rounded border p-2">
            <strong>KiCad 10.0.x</strong> — obligatoire pour placement, DRC, Gerbers et vue 3D
          </li>
          <li className="rounded border p-2">
            <strong>Java 17/21/25 + freerouting.jar</strong> — optionnel (routage avancé)
          </li>
        </ul>
        {prereqs && (
          <div className="mt-3 space-y-1">
            <p
              className={`text-sm font-semibold ${prereqs.ready ? 'text-green-700' : 'text-amber-700'}`}
            >
              {prereqs.ready
                ? 'Appareil prêt pour le flux PCB complet.'
                : 'Dépendances manquantes.'}
            </p>
            {prereqs.items.map((item) => (
              <div key={item.id} className="flex items-start gap-2 text-xs">
                <span className={item.ok ? 'text-green-600' : 'text-red-600'}>
                  {item.ok ? '✓' : '✗'}
                </span>
                <span>
                  {item.label} {item.required ? '(obligatoire)' : '(optionnel)'} — {item.detail}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {sorted.length === 0 ? (
          <div className="col-span-full rounded-xl border border-border bg-muted p-12 text-center">
            <Monitor className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
            <h3 className="text-lg font-medium text-foreground">Aucun installateur disponible</h3>
          </div>
        ) : (
          sorted.map((inst) => (
            <div
              key={inst.id}
              className="flex flex-col rounded-xl border border-border bg-card p-6 shadow-sm transition hover:shadow-md"
            >
              <div className="mb-4 flex items-center justify-between">
                <span className="rounded bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                  {inst.version}
                </span>
                {deviceOs === inst.os && (
                  <span className="rounded bg-green-100 px-2 py-0.5 text-[10px] font-semibold text-green-700">
                    Pour cet appareil
                  </span>
                )}
                <span className="text-sm text-muted-foreground">{formatSize(inst.fileSize)}</span>
              </div>

              {inst.isLatest && (
                <div className="mb-3 inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                  <Crown className="h-3.5 w-3.5" /> Version Officielle
                </div>
              )}

              <div className="mb-6 flex items-center">
                <div className="mr-3">
                  <Monitor className="h-6 w-6 text-muted-foreground" />
                </div>
                <div>
                  <h3 className="font-semibold text-foreground capitalize">
                    PartIVA pour {inst.os}
                  </h3>
                  <p className="text-sm text-muted-foreground">.{inst.fileType}</p>
                </div>
              </div>

              <div className="mt-auto flex flex-col gap-2">
                <a
                  href={`/api/desktop-builds/${inst.id}/download`}
                  className="flex w-full items-center justify-center rounded-lg bg-tech-primary px-4 py-2 text-sm font-medium text-white transition hover:bg-tech-primary-deep"
                >
                  <Download className="mr-2 h-4 w-4" /> Télécharger
                </a>

                {!inst.isLatest && (
                  <button
                    onClick={() => handlePublish(inst.id)}
                    disabled={busyId === inst.id}
                    className="flex w-full items-center justify-center rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-amber-800 transition hover:bg-amber-100 disabled:opacity-50"
                  >
                    {busyId === inst.id ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Star className="mr-2 h-4 w-4" />
                    )}
                    Définir comme version officielle
                  </button>
                )}

                <button
                  onClick={() => handleDelete(inst.id)}
                  disabled={busyId === inst.id}
                  className="flex w-full items-center justify-center rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-red-700 transition hover:bg-red-100 disabled:opacity-50"
                >
                  {busyId === inst.id ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Trash2 className="mr-2 h-4 w-4" />
                  )}
                  Supprimer
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
