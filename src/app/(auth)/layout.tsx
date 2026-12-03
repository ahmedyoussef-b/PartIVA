'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowLeft, CircuitBoard, Check, ShieldCheck, Layers, Cpu } from 'lucide-react';
import { ThemeToggle } from '@/components/layout/theme-toggle';
import { CircuitArt } from '@/components/landing/CircuitArt';
import { CoordTag, TraceLines } from '@/components/layout/decor';

const FEATURES = [
  { icon: Layers, text: 'Cahiers des charges structurés et versionnés' },
  { icon: Cpu, text: 'Suivi du sourcing, du placement et du routage' },
  { icon: ShieldCheck, text: 'Contrôles DRC/ERC et exports fabrication' },
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen bg-background">
      {/* Panneau éditorial */}
      <aside className="relative hidden w-[46%] flex-col justify-between overflow-hidden bg-ink p-10 text-white lg:flex xl:w-1/2 xl:p-14">
        <div className="absolute inset-0 bg-blueprint-dark opacity-60" />
        <CircuitArt className="pointer-events-none absolute -right-16 bottom-0 h-[70%] w-[70%] text-forest opacity-40" />
        <TraceLines className="pointer-events-none absolute inset-0 h-full w-full text-signal/20" />
        <div className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-forest/40 blur-[110px]" />
        <div className="pointer-events-none absolute right-0 bottom-0 h-64 w-64 rounded-full bg-signal/10 blur-[90px]" />

        <div className="relative flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-signal text-ink">
              <CircuitBoard className="h-5 w-5 stroke-[2]" />
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-heading text-base font-bold tracking-tight">PartIVA</span>
              <span className="mt-1 font-mono text-[10px] tracking-[0.22em] text-sand/70 uppercase">
                PCB Studio
              </span>
            </span>
          </Link>
          <span className="font-mono text-[10px] tracking-[0.2em] text-white/35 uppercase">
            Espace sécurisé
          </span>
        </div>

        <div className="relative max-w-md">
          <CoordTag tone="signal">Atelier numérique</CoordTag>
          <h2 className="mt-5 font-display text-4xl leading-[1.02] xl:text-5xl">
            Vos cartes,
            <br />
            <span className="text-sand/90 italic">du besoin au Gerber.</span>
          </h2>
          <p className="mt-5 text-sm leading-relaxed text-white/60">
            Un espace unique pour déposer vos cahiers des charges, suivre chaque étape de conception
            et récupérer vos dossiers de fabrication.
          </p>
          <ul className="mt-8 space-y-3.5">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <li key={feature.text} className="flex items-center gap-3 text-sm text-white/75">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white/10 text-signal">
                    <Icon className="h-4 w-4" />
                  </span>
                  {feature.text}
                </li>
              );
            })}
          </ul>
        </div>

        <div className="relative flex items-center justify-between border-t border-white/10 pt-5">
          <span className="flex items-center gap-2 text-xs text-white/45">
            <Check className="h-3.5 w-3.5 text-signal" />
            Traçabilité complète de chaque décision
          </span>
          <span className="font-mono text-[10px] tracking-[0.2em] text-white/25 uppercase">
            TN · 34°44′N
          </span>
        </div>
      </aside>

      {/* Zone formulaire */}
      <div className="relative flex flex-1 flex-col">
        <div className="pointer-events-none absolute inset-0 bg-blueprint [mask-image:linear-gradient(to_bottom,black,transparent_60%)] opacity-30 lg:hidden" />
        <header className="relative flex items-center justify-between p-5 sm:p-6">
          <Link href="/" className="flex items-center gap-2.5 lg:hidden">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-ink text-white dark:bg-forest">
              <CircuitBoard className="h-4.5 w-4.5" />
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-heading text-sm font-bold">PartIVA</span>
              <span className="mt-0.5 font-mono text-[9px] tracking-[0.2em] text-forest uppercase dark:text-emerald-400">
                PCB Studio
              </span>
            </span>
          </Link>
          <div className="ml-auto flex items-center gap-2">
            <Link
              href="/"
              className="hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:inline-flex"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Retour au site
            </Link>
            <ThemeToggle />
          </div>
        </header>

        <main className="relative flex flex-1 items-center justify-center px-5 py-8 sm:px-8">
          <div className="w-full max-w-md">{children}</div>
        </main>

        <footer className="relative px-6 pb-6 text-center">
          <p className="font-mono text-[10px] tracking-[0.16em] text-muted-foreground uppercase">
            PartIVA PCB Studio · Sousse &amp; Sfax
          </p>
        </footer>
      </div>
    </div>
  );
}
