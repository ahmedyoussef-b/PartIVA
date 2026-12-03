import Link from 'next/link';
import { CheckCircle2, ArrowRight, CircuitBoard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CoordTag, FrameCorners, TraceLines } from '@/components/layout/decor';

export const metadata = {
  title: 'Cahier PCB reçu — PartIVA PCB Studio',
};

export default function DemandeConfirmationPage() {
  return (
    <div className="relative flex min-h-[78vh] items-center overflow-hidden py-16">
      <div className="pointer-events-none absolute inset-0 bg-blueprint [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)] opacity-40" />
      <div className="relative container">
        <div className="shadow-frame relative mx-auto max-w-2xl overflow-hidden rounded-2xl border border-border/70 bg-card p-8 text-center sm:p-12">
          <FrameCorners tone="forest" size="lg" />
          <TraceLines className="pointer-events-none absolute inset-0 h-full w-full text-forest/10" />
          <div className="relative">
            <CoordTag tone="forest" className="justify-center">
              Dossier transmis
            </CoordTag>
            <div className="mx-auto mt-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h1 className="mt-6 font-display text-4xl leading-[1.05] tracking-tight sm:text-5xl">
              Cahier des charges reçu
            </h1>
            <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-muted-foreground sm:text-base">
              Nos ingénieurs électroniques vont analyser votre projet et vous recontacteront par
              email avec un devis et un plan d’action.
            </p>

            <div className="mx-auto mt-8 flex max-w-md flex-col items-center gap-3 sm:flex-row sm:justify-center">
              <Button asChild className="w-full gap-2 rounded-full sm:w-auto">
                <Link href="/">
                  Retour à l’accueil
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" className="w-full gap-2 rounded-full sm:w-auto">
                <Link href="/contact">
                  <CircuitBoard className="h-4 w-4" />
                  Parler à un ingénieur
                </Link>
              </Button>
            </div>

            <p className="mt-8 font-mono text-[10px] tracking-[0.18em] text-muted-foreground uppercase">
              Réponse sous 48 h ouvrées · PartIVA PCB Studio
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
