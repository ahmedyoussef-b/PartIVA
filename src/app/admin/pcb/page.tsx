'use client';

import Link from 'next/link';
import { Cpu, FileText, ArrowRight, Library } from 'lucide-react';
import { FrameCorners, PcbFrame } from '@/components/layout/decor';
import { PageHeader } from '@/components/layout/page-shell';

export default function PcbStudioPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <PageHeader
        index="03"
        eyebrow="PCB Design Studio"
        title="Choisissez votre point de départ"
        description="Partez de zéro ou reprenez un cahier des charges client : le studio vous guide jusqu’au dossier de fabrication."
      />

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <Link
          href="/admin/pcb/nouveau"
          className="group relative block"
          onClick={() =>
            console.info('[PCB:STUDIO] Choix du mode de conception', { mode: 'from_scratch' })
          }
        >
          <PcbFrame
            tone="signal"
            className="h-full transition-all group-hover:-translate-y-1 group-hover:shadow-lg"
          >
            <div className="flex items-start justify-between">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-signal text-ink">
                <Cpu className="h-6 w-6" />
              </span>
              <span className="font-mono text-[10px] tracking-[0.2em] text-muted-foreground/60">
                01
              </span>
            </div>
            <h2 className="mt-6 font-display text-2xl leading-tight">
              Concevoir une nouvelle carte
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Partir de zéro : définir les exigences et concevoir la carte étape par étape.
            </p>
            <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-forest dark:text-emerald-400">
              Créer un projet vierge
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </span>
          </PcbFrame>
        </Link>

        <Link
          href="/admin/pcb/projets"
          className="group relative block"
          onClick={() =>
            console.info('[PCB:STUDIO] Choix du mode de conception', { mode: 'from_client' })
          }
        >
          <PcbFrame
            tone="forest"
            className="h-full transition-all group-hover:-translate-y-1 group-hover:shadow-lg"
          >
            <div className="flex items-start justify-between">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-forest text-white dark:bg-emerald-500 dark:text-emerald-950">
                <FileText className="h-6 w-6" />
              </span>
              <span className="font-mono text-[10px] tracking-[0.2em] text-muted-foreground/60">
                02
              </span>
            </div>
            <h2 className="mt-6 font-display text-2xl leading-tight">
              Concevoir à partir d’un cahier client
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Reprendre une demande client non consultée et concevoir la carte selon ses
              spécifications.
            </p>
            <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-forest dark:text-emerald-400">
              Voir les demandes clients
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </span>
          </PcbFrame>
        </Link>
      </div>

      <div className="relative overflow-hidden rounded-2xl border border-border/70 bg-card p-5">
        <FrameCorners tone="forest" size="sm" />
        <Link
          href="/admin/pcb/bibliotheque"
          className="flex items-center justify-between gap-4 text-sm font-medium"
        >
          <span className="flex items-center gap-2.5">
            <Library className="h-4 w-4 text-forest dark:text-emerald-400" />
            Consulter la bibliothèque de composants
          </span>
          <ArrowRight className="h-4 w-4 text-muted-foreground" />
        </Link>
      </div>
    </div>
  );
}
