import Link from 'next/link';
import {
  ArrowRight,
  CircuitBoard,
  Cpu,
  Layers,
  CheckCircle2,
  Download,
  PhoneCall,
  ListChecks,
  Boxes,
  ShieldCheck,
} from 'lucide-react';

const SERVICES = [
  {
    icon: ListChecks,
    title: 'Cahier des charges structuré',
    description:
      'Votre besoin est traduit en exigences vérifiables : usage, fonction, contraintes mécaniques,-alimentation et qualité.',
  },
  {
    icon: Cpu,
    title: 'Sélection des composants',
    description:
      'Choix des composants et de leurs empreintes, avec sourcing et tarification en vue de la fabrication.',
  },
  {
    icon: Layers,
    title: 'Schémas, placement et routage',
    description:
      'Netlist, placement automatique et routage contrôlé : chaque itération est évaluée et tracée.',
  },
  {
    icon: Download,
    title: 'Dossier de fabrication',
    description:
      'Gerbers, perçage, nomenclature et fichier de posage, prêts pour un devis auprès de votre fabricant.',
  },
];

const STEPS = [
  'Déposez votre cahier des charges PCB',
  'Nos ingénieurs valident les exigences',
  'Conception, contrôles DRC et devis',
  'Fabrication et livraison de la carte',
];

export default function HomePage() {
  return (
    <div className="flex flex-col bg-tech-surface-subtle">
      <section className="relative flex min-h-[80vh] items-center overflow-hidden bg-tech-navy py-20 text-white">
        <div className="pointer-events-none absolute inset-0 [background-image:linear-gradient(to_right,#ffffff_1px,transparent_1px),linear-gradient(to_bottom,#ffffff_1px,transparent_1px)] [background-size:4rem_4rem] opacity-[0.07]" />
        <div className="relative z-10 container mx-auto max-w-5xl px-4 text-center sm:px-6 lg:px-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-xs font-semibold tracking-wider text-tech-primary-light uppercase">
            <CircuitBoard className="h-4 w-4" />
            PartIVA PCB Studio
          </div>
          <h1 className="mt-8 font-heading text-4xl leading-tight font-bold tracking-tight sm:text-5xl lg:text-6xl">
            Du cahier des charges à la carte électronique{' '}
            <span className="bg-gradient-to-r from-tech-primary via-tech-accent to-tech-primary-light bg-clip-text text-transparent">
              prête à fabriquer
            </span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-tech-text-body-dark sm:text-lg">
            Une idée, un besoin de modernisation ou une carte à faire évoluer ? Nos ingénieurs
            construisent un dossier de fabrication complet, vérifié et directement exploitable.
          </p>
          <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <Link
              href="/demande"
              className="group inline-flex w-full items-center justify-center gap-2.5 rounded-full bg-tech-primary px-8 py-4 text-sm font-semibold text-white transition-all hover:-translate-y-0.5 hover:bg-tech-accent sm:w-auto"
            >
              Déposer un cahier PCB
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
            <Link
              href="/contact"
              className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-white/20 bg-white/5 px-8 py-4 text-sm font-medium text-white transition-all hover:border-tech-primary hover:bg-white/10 sm:w-auto"
            >
              <PhoneCall className="h-4 w-4 text-tech-primary-light" />
              Parler à un ingénieur
            </Link>
          </div>
        </div>
      </section>

      <section className="border-t border-tech-border bg-white py-20 lg:py-28">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-14 max-w-3xl space-y-4 text-center">
            <span className="font-mono text-xs font-bold tracking-wider text-tech-primary uppercase">
              Nos services
            </span>
            <h2 className="font-heading text-3xl font-bold tracking-tight text-tech-navy sm:text-4xl">
              Un seul studio, tout le cycle de conception
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
            {SERVICES.map((service) => {
              const Icon = service.icon;
              return (
                <div
                  key={service.title}
                  className="flex flex-col gap-4 rounded-tech-card border border-tech-border bg-tech-surface-subtle/50 p-7 transition-all hover:border-tech-primary hover:bg-white hover:shadow-tech-hover"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-tech-primary/10 text-tech-primary">
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="font-heading text-lg font-bold text-tech-navy">{service.title}</h3>
                  <p className="text-sm leading-relaxed text-tech-text-body">
                    {service.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="border-t border-tech-border bg-tech-surface-subtle py-20">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <h2 className="font-heading text-3xl font-bold tracking-tight text-tech-navy sm:text-4xl">
              Comment ça marche
            </h2>
          </div>
          <ol className="mx-auto grid max-w-5xl grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, index) => (
              <li
                key={step}
                className="rounded-tech-card border border-tech-border bg-white p-6 shadow-tech"
              >
                <span className="font-mono text-xs font-bold text-tech-primary">0{index + 1}</span>
                <p className="mt-3 text-sm font-medium text-tech-navy">{step}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="bg-tech-navy py-20 text-white">
        <div className="container mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-xs font-semibold text-tech-primary-light">
            <ShieldCheck className="h-4 w-4" />
            Dossier vérifié avant fabrication
          </div>
          <h2 className="mt-6 font-heading text-3xl font-bold tracking-tight sm:text-4xl">
            Prêt à lancer votre carte ?
          </h2>
          <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-tech-text-body-dark">
            Déposez votre cahier des charges : nos ingénieurs reviennent vers vous avec un devis et
            un plan de conception.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <Link
              href="/demande"
              className="group inline-flex w-full items-center justify-center gap-2.5 rounded-full bg-tech-primary px-9 py-4 text-base font-semibold text-white transition-all hover:bg-tech-accent sm:w-auto"
            >
              Déposer mon cahier PCB
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
            <Link
              href="/contact"
              className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-white/20 px-8 py-4 text-base font-medium text-white transition-all hover:bg-white/10 sm:w-auto"
            >
              Contacter l&apos;atelier
            </Link>
          </div>
          <div className="mt-10 flex items-center justify-center gap-2 text-xs text-tech-text-body-dark">
            <Boxes className="h-4 w-4" />
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            Prototype ou petite série, avec accompagnement fabrication.
          </div>
        </div>
      </section>
    </div>
  );
}
