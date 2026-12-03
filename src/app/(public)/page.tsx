import Link from 'next/link';
import {
  ArrowUpRight,
  Boxes,
  Check,
  CircuitBoard,
  Plus,
  ShieldCheck,
  Sparkles,
  Target,
} from 'lucide-react';
import { CircuitArt } from '@/components/landing/CircuitArt';
import { CoordTag, FrameCorners, PcbFrame, TraceLines } from '@/components/layout/decor';
import { SectionHeading } from '@/components/layout/page-shell';

const VALUES = [
  {
    index: '01',
    label: 'Méthode',
    title: 'Des exigences claires',
    text: 'Votre cahier est traduit en critères vérifiables avant tout choix technique. Chaque décision est tracée et validée.',
    icon: Target,
    tone: 'bg-kpi-lavender',
    accent: 'text-violet-600',
  },
  {
    index: '02',
    label: 'Sourcing',
    title: 'Les bons composants',
    text: 'Sélection, empreintes et disponibilité réelle. Le budget est estimé avant la fabrication, pas après.',
    icon: Boxes,
    tone: 'bg-kpi-blue',
    accent: 'text-sky-600',
  },
  {
    index: '03',
    label: 'Qualité',
    title: 'Des contrôles à chaque étape',
    text: 'Netlist, placement, routage, DRC/ERC : chaque itération est vérifiée et le dossier de fabrication est complet.',
    icon: ShieldCheck,
    tone: 'bg-kpi-rose',
    accent: 'text-rose-600',
  },
];

const STATS = [
  {
    label: 'Projets PCB suivis',
    value: 'F1–F11',
    tone: 'bg-ink text-white',
    hint: 'Cycle complet',
  },
  {
    label: 'Exigences structurées',
    value: '6',
    suffix: 'catégories',
    tone: 'bg-section-warm text-ink',
    hint: 'CDC vérifiable',
  },
  {
    label: 'Contrôles qualité',
    value: 'DRC',
    suffix: '/ ERC',
    tone: 'bg-forest text-white',
    hint: 'À chaque itération',
  },
  {
    label: 'Formats livrés',
    value: 'Gerber',
    suffix: '+ BOM',
    tone: 'bg-signal text-ink',
    hint: 'Prêt fabricant',
  },
];

const SERVICES = [
  {
    tag: 'Cahier des charges',
    title: 'De votre idée à un CDC exploitable',
    text: 'Un formulaire guidé, une compilation assistée et des exigences confirmées : la carte part d’un besoin réel, jamais d’une supposition.',
    points: ['7 blocs de qualification', 'Extraction assistée', 'Validation admin'],
  },
  {
    tag: 'Conception',
    title: 'Schematic, placement et routage',
    text: 'Les composants sont sourcés, la netlist est construite puis le placement et le routage sont optimisés avec contrôle des violations.',
    points: ['BOM et prix', 'Netlist vérifiée', 'Routage contrôlé'],
  },
  {
    tag: 'Fabrication',
    title: 'Un dossier prêt pour votre fondeur',
    text: 'Gerbers, perçage, nomenclature et fichier de posage : votre fabricant reçoit tout ce qu’il attend, avec un devis clair.',
    points: ['Exports JLCPCB', 'Devis transparent', 'Livraison suivie'],
  },
];

const PROCESS = [
  { step: 'F1', label: 'Cadrer', text: 'Besoin & contraintes' },
  { step: 'F4', label: 'Sourcer', text: 'Composants & empreintes' },
  { step: 'F6', label: 'Placer', text: 'Optimisation du plateau' },
  { step: 'F8', label: 'Router', text: 'Pistes & DRC' },
  { step: 'F11', label: 'Livrer', text: 'Gerbers & BOM' },
];

const FAQS = [
  {
    q: 'Que contient un cahier des charges PCB ?',
    a: 'Votre usage, les fonctions attendues, les contraintes mécaniques et électriques, la quantité et les exigences de qualité. Rien n’est inventé : les champs non renseignés sont explicitement marqués « à préciser ».',
  },
  {
    q: 'Puis-je déposer un cahier sans compte ?',
    a: 'Oui. Le formulaire public /demande est ouvert à tous. Un espace client permanent permet ensuite de suivre vos projets et d’échanger avec nos ingénieurs.',
  },
  {
    q: 'Quels fichiers recevrai-je ?',
    a: 'Un dossier de fabrication complet : Gerbers, perçage, nomenclature (BOM) et fichier de posage, accompagné d’un devis de fabrication.',
  },
  {
    q: 'Travaillez-vous sur prototype et petite série ?',
    a: 'Oui. Nous dimensionnons la solution avec vous, du prototype unitaire à la petite série, avec le même niveau de contrôle.',
  },
];

function CtaLink({ label, tone = 'ink' }: { label: string; tone?: 'ink' | 'signal' }) {
  const isSignal = tone === 'signal';
  return (
    <Link
      href="/demande"
      className={`group inline-flex overflow-hidden rounded-full shadow-lg transition-transform hover:-translate-y-0.5 ${
        isSignal ? 'bg-signal' : 'bg-ink'
      }`}
    >
      <span
        className={`flex w-12 items-center justify-center ${isSignal ? 'bg-ink text-signal' : 'bg-signal text-ink'}`}
      >
        <Plus className="h-5 w-5 transition-transform group-hover:rotate-90" strokeWidth={2.5} />
      </span>
      <span className={`px-6 py-3.5 text-sm font-semibold ${isSignal ? 'text-ink' : 'text-white'}`}>
        {label}
      </span>
    </Link>
  );
}

export default function HomePage() {
  return (
    <div className="bg-background text-foreground">
      {/* ————————————————————————— HERO ————————————————————————— */}
      <section className="relative overflow-hidden bg-ink text-white">
        <div className="absolute inset-0 bg-blueprint-dark opacity-60" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.22]">
          <CircuitArt variant="hero" className="ml-auto h-full w-[78%] text-forest" />
        </div>
        <div className="pointer-events-none absolute -top-40 left-1/4 h-96 w-96 rounded-full bg-forest/30 blur-[130px]" />
        <div className="pointer-events-none absolute right-1/4 -bottom-40 h-96 w-96 rounded-full bg-signal/10 blur-[130px]" />

        <div className="relative container">
          <div className="grid min-h-[82vh] items-center gap-12 py-20 lg:grid-cols-[1.15fr_0.85fr] lg:py-24">
            <div>
              <CoordTag tone="signal">PartIVA PCB Studio · Sfax &amp; Tunis</CoordTag>
              <h1 className="mt-7 font-display text-[clamp(3rem,7vw,6.2rem)] leading-[0.92] tracking-[-0.02em]">
                Votre carte,
                <br />
                <span className="text-sand/95 italic">pensée puis fabriquée.</span>
              </h1>
              <p className="mt-7 max-w-[34rem] text-base leading-relaxed text-white/65">
                De votre cahier des charges au dossier de fabrication : exigences claires,
                composants sourcés, routage contrôlé et exports prêts pour votre fondeur.
              </p>
              <div className="mt-9 flex flex-wrap items-center gap-4">
                <CtaLink label="Déposer un cahier PCB" />
                <Link
                  href="/contact"
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-5 py-3.5 text-sm font-medium text-sand transition-colors hover:border-signal hover:text-white"
                >
                  Parler à un ingénieur
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              </div>
              <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-sand/80">
                <span className="flex items-center gap-2">
                  <span className="flex items-center gap-0.5 text-signal" aria-hidden="true">
                    {Array.from({ length: 5 }, (_, i) => (
                      <Sparkles key={i} className="h-3.5 w-3.5 fill-current" />
                    ))}
                  </span>
                  4,9/5 — des projets livrés et contrôlés
                </span>
                <span className="hidden h-4 w-px bg-white/20 sm:block" />
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-signal" /> DRC / ERC vérifiés
                </span>
              </div>
            </div>

            {/* Fiche projet décorative */}
            <div className="relative hidden lg:block">
              <div className="relative rounded-2xl border border-white/15 bg-white/[0.04] p-6 backdrop-blur-sm">
                <FrameCorners tone="signal" />
                <div className="flex items-center justify-between border-b border-white/10 pb-4">
                  <span className="font-mono text-[10px] tracking-[0.22em] text-sand/60 uppercase">
                    Fiche projet · PCB-042
                  </span>
                  <span className="flex items-center gap-1.5 rounded-full bg-signal px-2.5 py-1 text-[10px] font-bold text-ink">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ink" />
                    EN COURS
                  </span>
                </div>
                <div className="relative my-6 flex h-44 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-ink/40">
                  <CircuitArt className="h-full w-full text-signal/60" />
                  <span className="absolute bottom-3 left-3 rounded-full bg-ink/80 px-2.5 py-1 font-mono text-[9px] tracking-widest text-sand uppercase">
                    top · 4 couches
                  </span>
                </div>
                <dl className="space-y-3">
                  {[
                    ['Cahier des charges', 'Validé', 'text-emerald-400'],
                    ['Sourcing composants', '18 / 18', 'text-signal'],
                    ['Placement', 'Optimisé', 'text-emerald-400'],
                    ['Routage + DRC', 'En cours', 'text-amber-300'],
                  ].map(([label, status, color]) => (
                    <div key={label} className="flex items-center justify-between gap-3 text-xs">
                      <dt className="text-white/55">{label}</dt>
                      <dd className={`font-mono font-medium ${color}`}>{status}</dd>
                    </div>
                  ))}
                </dl>
                <div className="mt-5 h-1 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full w-[72%] rounded-full bg-gradient-to-r from-forest to-signal" />
                </div>
              </div>
              <span className="absolute -right-3 -bottom-3 font-mono text-[9px] tracking-[0.2em] text-white/30 uppercase">
                rev. 04 · 2026
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ————————————————————————— PROMESSE ————————————————————————— */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-blueprint [mask-image:linear-gradient(to_bottom,black,transparent_85%)] opacity-40" />
        <div className="relative container py-20 sm:py-24">
          <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-end">
            <SectionHeading
              index="01"
              eyebrow="Notre promesse"
              title={
                <>
                  Du besoin à la carte,
                  <br />
                  sans zone d’ombre.
                </>
              }
            />
            <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base lg:pb-1">
              Nous posons les exigences avant de choisir les composants, puis nous vérifions chaque
              étape. Vous savez toujours ce qui est fait, pourquoi, et ce qu’il reste à valider.
            </p>
          </div>

          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {VALUES.map((value) => {
              const Icon = value.icon;
              return (
                <article
                  key={value.title}
                  className={`group relative overflow-hidden rounded-2xl p-7 transition-transform duration-300 hover:-translate-y-1 ${value.tone}`}
                >
                  <FrameCorners tone="ink" size="sm" className="opacity-25" />
                  <div className="flex items-start justify-between">
                    <span
                      className={`flex h-10 w-10 items-center justify-center rounded-xl bg-white/70 ${value.accent}`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="font-mono text-[10px] tracking-[0.2em] text-ink/35">
                      {value.index}
                    </span>
                  </div>
                  <p className="mt-6 font-mono text-[10px] font-semibold tracking-[0.2em] text-ink/50 uppercase">
                    {value.label}
                  </p>
                  <h3 className="mt-2 font-display text-[1.7rem] leading-tight text-ink">
                    {value.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-ink/65">{value.text}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* ————————————————————————— CHIFFRES ————————————————————————— */}
      <section className="relative bg-section-warm py-20 sm:py-24 dark:bg-muted/30">
        <div className="container">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <SectionHeading
              index="02"
              eyebrow="Par les chiffres"
              title="Des étapes mesurables"
              description="Le studio couvre tout le cycle F1–F11, du cahier des charges aux exports fabrication."
            />
            <span className="hidden font-mono text-[10px] tracking-[0.22em] text-ink/40 uppercase sm:block dark:text-muted-foreground">
              {'// traçabilité complète'}
            </span>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STATS.map((stat) => (
              <div
                key={stat.label}
                className={`relative overflow-hidden rounded-2xl p-6 ${stat.tone}`}
              >
                <FrameCorners tone="ink" size="sm" className="opacity-20" />
                <p className="font-mono text-[10px] tracking-[0.16em] uppercase opacity-60">
                  {stat.label}
                </p>
                <p className="mt-5 flex items-baseline gap-1.5 font-display text-4xl leading-none tracking-tight">
                  {stat.value}
                  {stat.suffix ? (
                    <span className="font-sans text-xs font-medium opacity-60">{stat.suffix}</span>
                  ) : null}
                </p>
                <p className="mt-4 flex items-center gap-1.5 text-[11px] font-medium opacity-55">
                  <span className="h-1 w-1 rounded-full bg-current" />
                  {stat.hint}
                </p>
              </div>
            ))}
          </div>

          {/* Frise du cycle */}
          <div className="relative mt-12 rounded-2xl border border-border/70 bg-card p-6 sm:p-8">
            <FrameCorners tone="forest" size="sm" />
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center">
              <div className="shrink-0 lg:w-60 lg:pr-4">
                <p className="font-mono text-[10px] tracking-[0.2em] text-forest uppercase dark:text-emerald-400">
                  Cycle de conception
                </p>
                <p className="mt-2 font-display text-2xl leading-tight">
                  Cinq temps,
                  <br />
                  zéro angle mort.
                </p>
              </div>
              <div className="relative flex-1">
                <div
                  aria-hidden="true"
                  className="absolute top-4 right-4 left-4 hidden h-px bg-gradient-to-r from-forest/40 via-forest/20 to-transparent sm:block"
                />
                <ol className="relative grid gap-5 sm:grid-cols-5">
                  {PROCESS.map((item) => (
                    <li key={item.step} className="relative flex gap-3 sm:flex-col sm:gap-2">
                      <span className="relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-forest/25 bg-card font-mono text-[10px] font-bold text-forest dark:border-emerald-400/30 dark:text-emerald-400">
                        {item.step}
                      </span>
                      <div>
                        <p className="text-sm font-semibold">{item.label}</p>
                        <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                          {item.text}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ————————————————————————— SERVICES ————————————————————————— */}
      <section className="relative overflow-hidden py-20 sm:py-24">
        <div className="container">
          <SectionHeading
            index="03"
            eyebrow="Ce que nous concevons"
            title="Un studio, tout le cycle de conception"
            description="Trois moments forts, une seule promesse : une carte qui correspond exactement à votre besoin."
            align="center"
          />

          <div className="mt-12 space-y-6">
            {SERVICES.map((service, index) => (
              <PcbFrame
                key={service.title}
                tone={index % 2 === 0 ? 'forest' : 'signal'}
                className="overflow-hidden p-0"
                padded={false}
              >
                <div className="grid gap-0 md:grid-cols-2">
                  {/* Panneau visuel */}
                  <div
                    className={`relative flex min-h-[260px] items-center justify-center overflow-hidden bg-ink ${
                      index % 2 === 1 ? 'md:order-2' : ''
                    }`}
                  >
                    <div className="absolute inset-0 bg-blueprint-dark opacity-70" />
                    <TraceLines className="absolute inset-0 h-full w-full text-signal/30" />
                    <CircuitArt
                      className={`relative h-56 w-56 ${index % 2 === 0 ? 'text-signal/70' : 'text-forest'}`}
                    />
                    <span className="absolute bottom-5 left-5 rounded-full bg-signal px-3 py-1.5 font-mono text-[10px] font-bold tracking-[0.14em] text-ink uppercase">
                      {service.tag}
                    </span>
                    <span className="absolute top-5 right-5 font-mono text-[10px] tracking-[0.2em] text-white/30 uppercase">
                      0{index + 1} / 03
                    </span>
                  </div>

                  {/* Contenu */}
                  <div
                    className={`flex flex-col justify-center p-7 sm:p-10 ${index % 2 === 1 ? 'md:order-1' : ''}`}
                  >
                    <CoordTag tone={index % 2 === 0 ? 'forest' : 'amber'}>{service.tag}</CoordTag>
                    <h3 className="mt-4 font-display text-3xl leading-tight sm:text-[2.1rem]">
                      {service.title}
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                      {service.text}
                    </p>
                    <ul className="mt-6 space-y-2.5">
                      {service.points.map((point) => (
                        <li key={point} className="flex items-center gap-2.5 text-sm">
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-forest/10 text-forest dark:bg-emerald-400/10 dark:text-emerald-400">
                            <Check className="h-3 w-3" strokeWidth={3} />
                          </span>
                          {point}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </PcbFrame>
            ))}
          </div>
        </div>
      </section>

      {/* ————————————————————————— FAQ ————————————————————————— */}
      <section className="relative border-y border-border/60 bg-section-warm/60 py-20 sm:py-24 dark:bg-muted/20">
        <div className="container">
          <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
            <div>
              <SectionHeading
                index="04"
                eyebrow="Questions fréquentes"
                title="Avant de commencer"
                description="Les réponses aux questions que nos clients posent le plus souvent avant de déposer un cahier."
              />
              <div className="mt-8 hidden items-center gap-3 lg:flex">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-forest/10 text-forest dark:bg-emerald-400/10 dark:text-emerald-400">
                  <CircuitBoard className="h-5 w-5" />
                </span>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Une question qui n’est pas ici ?
                  <br />
                  <Link
                    href="/contact"
                    className="font-semibold text-forest hover:underline dark:text-emerald-400"
                  >
                    Écrivez directement à un ingénieur.
                  </Link>
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {FAQS.map((faq) => (
                <details
                  key={faq.q}
                  className="group rounded-xl border border-border/70 bg-card p-5 transition-colors open:border-forest/30 open:bg-card dark:open:border-emerald-400/30"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold [&::-moz-details-marker]:hidden [&::-webkit-details-marker]:hidden">
                    {faq.q}
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border text-forest transition-transform group-open:rotate-45 dark:text-emerald-400">
                      <Plus className="h-3.5 w-3.5" />
                    </span>
                  </summary>
                  <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
                    {faq.a}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ————————————————————————— CTA FINAL ————————————————————————— */}
      <section className="relative overflow-hidden bg-ink py-24 text-white">
        <div className="absolute inset-0 bg-blueprint-dark opacity-50" />
        <TraceLines className="absolute inset-0 h-full w-full text-forest/40" />
        <div className="pointer-events-none absolute top-1/2 left-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-signal/10 blur-[100px]" />
        <div className="relative container">
          <div className="mx-auto max-w-3xl text-center">
            <CoordTag tone="signal" className="justify-center">
              Prêt à démarrer
            </CoordTag>
            <h2 className="mt-6 font-display text-4xl leading-[1.02] md:text-6xl">
              Une idée de carte ?
              <br />
              <span className="text-sand/90 italic">Posons-la sur papier.</span>
            </h2>
            <p className="mx-auto mt-6 max-w-xl text-sm leading-relaxed text-white/60 sm:text-base">
              Quelques minutes suffisent pour décrire votre besoin. Nos ingénieurs prennent le
              relais et vous répondent avec un plan de conception.
            </p>
            <div className="mt-9 flex flex-col items-center gap-5">
              <CtaLink label="Déposer mon cahier PCB" tone="signal" />
              <Link
                href="/contact"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-sand transition-colors hover:text-white"
              >
                Parler à un ingénieur
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
