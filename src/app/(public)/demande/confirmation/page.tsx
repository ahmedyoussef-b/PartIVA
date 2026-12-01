import Link from 'next/link';
import { CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

export const metadata = {
  title: 'Cahier PCB reçu — PartIVA PCB Studio',
};

export default function DemandeConfirmationPage() {
  return (
    <div className="container mx-auto flex min-h-[60vh] max-w-2xl flex-col items-center justify-center px-4 py-16 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
        <CheckCircle2 className="h-8 w-8" />
      </div>
      <h1 className="mt-6 font-heading text-3xl font-bold tracking-tight text-tech-navy">
        Cahier des charges reçu
      </h1>
      <p className="mt-3 text-base leading-relaxed text-tech-text-body">
        Nos ingénieurs électroniques vont analyser votre projet et vous recontacteront par email
        avec un devis et un plan d&apos;action.
      </p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Button asChild>
          <Link href="/">Retour à l&apos;accueil</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/contact">Parler à un ingénieur</Link>
        </Button>
      </div>
    </div>
  );
}
