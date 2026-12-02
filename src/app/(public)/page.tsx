import Link from 'next/link';
import { Plus, ArrowUpRight } from 'lucide-react';
import { CircuitArt } from '@/components/landing/CircuitArt';

const VALUES = [
  {
    label: 'Méthode',
    title: 'Des exigences claires',
    text: 'Votre cahier est traduit en critères vérifiables avant tout choix technique. Chaque décision est tracée et validée.',
  },
  {
    label: 'Sourcing',
    title: 'Les bons composants',
    text: 'Sélection, empreintes et disponibilité réelle. Le budget est estimé avant la fabrication, pas après.',
  },
  {
    label: 'Qualité',
    title: 'Des contrôles à chaque étape',
    text: 'Netlist, placement, routage, DRC/ERC : chaque itération est vérifiée et le dossier de fabrication est complet.',
  },
];

const VALUE_TONES = ['bg-kpi-lavender', 'bg-kpi-blue', 'bg-kpi-rose'];

const STATS = [
  { label: 'Projets PCB suivis', value: 'F1–F11' },
  { label: 'Exigences structurées', value: '6 catégories' },
  { label: 'Contrôles qualité', value: 'DRC / ERC' },
  { label: 'Formats livrés', value: 'Gerber + BOM' },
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

const FAQS = [
  {
    q: 'Que contient un cahier des charges PCB ?',
    a: 'Votre usage, les fonctions attendues, les contraintes mécaniques et électriques, la quantity et les exigences de qualité. Rien n’est inventé : les champs non renseignés sont explicitement marqués « à préciser ».',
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
      className={`group inline-flex overflow-hidden rounded-full transition-transform hover:-translate-y-0.5 ${
        isSignal ? 'bg-signal' : 'bg-ink'
      }`}
    >
      <span
        className={`flex w-12 items-center justify-center ${isSignal ? 'bg-ink text-ink' : 'bg-signal text-ink'}`}
      >
        <Plus className="h-5 w-5" strokeWidth={2.5} />
      </span>
      <span className={`px-6 py-3.5 text-sm font-medium ${isSignal ? 'text-ink' : 'text-white'}`}>
        {label}
      </span>
    </Link>
  );
}

export default function HomePage() {
  return (
    <div className="bg-background text-foreground">
      {/* Hero — photo remplacée par un motif PCB vectoriel sombre */}
      <section className="relative overflow-hidden bg-ink text-white">
        <div className="pointer-events-none absolute inset-0 opacity-25">
          <CircuitArt variant="hero" className="ml-auto h-full w-[70%] text-forest" />
        </div>
        <div className="pointer-events-none absolute -top-40 left-1/4 h-96 w-96 rounded-full bg-forest/25 blur-[120px]" />
        <div className="pointer-events-none absolute right-1/4 -bottom-40 h-96 w-96 rounded-full bg-signal/10 blur-[120px]" />
        <div className="relative mx-auto max-w-5xl px-6 py-28 text-center lg:py-36">
          <p className="eyebrow text-sand">PartIVA PCB Studio · Sfax &amp; Tunis</p>
          <h1 className="mt-7 font-display text-[clamp(3rem,7vw,6rem)] leading-[0.95]">
            Votre carte,
            <br />
            pensée puis fabriquée.
          </h1>
          <p className="mx-auto mt-7 max-w-[34rem] text-base leading-relaxed text-white/65">
            De votre cahier des charges au dossier de fabrication : exigences claires, composants
            sourcés, routage contrôlé et exports prêts pour votre fondeur.
          </p>
          <div className="mt-9 flex justify-center">
            <CtaLink label="Déposer un cahier PCB" />
          </div>
          <p className="mt-8 flex items-center justify-center gap-2 text-sm text-sand/80">
            <span aria-hidden="true">★★★★★</span>
            <span>4,9/5 — des projets livrés et contrôlés</span>
          </p>
        </div>
      </section>

      {/* Promesse */}
      <section className="mx-auto max-w-4xl px-6 py-24 text-center">
        <p className="eyebrow text-forest">Notre promesse</p>
        <h2 className="mt-4 font-display text-4xl md:text-5xl">
          Du besoin à la carte, sans zone d’ombre.
        </h2>
        <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-ink/70">
          Nous posons les exigences avant de choisir les composants, puis nous vérifions chaque
          étape. Vous savez toujours ce qui est fait, pourquoi, et ce qu’il reste à valider.
        </p>
      </section>

      {/* Valeurs — cartes pastel */}
      <section className="mx-auto max-w-6xl px-6 pb-24">
        <div className="grid gap-4 md:grid-cols-3">
          {VALUES.map((value, index) => (
            <article key={value.title} className={`rounded-xl p-8 ${VALUE_TONES[index]}`}>
              <span className="text-forest" aria-hidden="true">
                ◆
              </span>
              <p className="eyebrow mt-5 text-[11px] text-ink/55">{value.label}</p>
              <h3 className="mt-3 font-display text-3xl">{value.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-ink/70">{value.text}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Chiffres — grille 2×2 */}
      <section className="bg-section-warm py-24">
        <div className="mx-auto max-w-5xl px-6 text-center">
          <p className="eyebrow text-forest">Par les chiffres</p>
          <h2 className="mt-4 font-display text-4xl md:text-5xl">Des étapes mesurables</h2>
          <p className="mx-auto mt-4 max-w-xl text-sm text-ink/65">
            Le studio couvre tout le cycle F1–F11, du cahier des charges aux exports fabrication.
          </p>
          <div className="mt-12 grid gap-4 sm:grid-cols-2">
            {STATS.map((stat) => (
              <div key={stat.label} className="rounded-xl bg-kpi-blue p-8 text-center">
                <p className="eyebrow text-[11px] text-ink/55">{stat.label}</p>
                <p className="mt-4 font-display text-5xl text-forest">{stat.value}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Services — alternance texte / visuel */}
      <section className="mx-auto max-w-6xl px-6 py-24">
        <div className="text-center">
          <p className="eyebrow text-forest">Ce que nous concevons</p>
          <h2 className="mt-4 font-display text-4xl md:text-5xl">
            Un studio, tout le cycle de conception
          </h2>
        </div>
        <div className="mt-12 space-y-6">
          {SERVICES.map((service, index) => (
            <article
              key={service.title}
              className="grid gap-8 rounded-2xl bg-section-warm p-6 md:grid-cols-2 md:items-center"
            >
              <div
                className={`relative flex h-64 items-center justify-center overflow-hidden rounded-xl bg-muted ${
                  index % 2 === 1 ? 'md:order-2' : ''
                }`}
              >
                <CircuitArt className="h-full w-full text-forest/25" />
                <span className="absolute bottom-4 left-4 rounded-full bg-ink px-3 py-1.5 text-[11px] font-medium text-white">
                  {service.tag}
                </span>
              </div>
              <div className={index % 2 === 1 ? 'md:order-1' : ''}>
                <h3 className="font-display text-3xl">{service.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-ink/70">{service.text}</p>
                <ul className="mt-5 space-y-2">
                  {service.points.map((point) => (
                    <li key={point} className="flex items-center gap-2 text-sm text-ink/80">
                      <span className="text-forest" aria-hidden="true">
                        ◆
                      </span>
                      {point}
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-4xl px-6 py-24">
        <p className="eyebrow text-forest">Questions fréquentes</p>
        <h2 className="mt-4 font-display text-4xl md:text-5xl">Avant de commencer</h2>
        <div className="mt-10 space-y-3">
          {FAQS.map((faq) => (
            <details key={faq.q} className="group rounded-xl bg-faq p-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium [&::-moz-details-marker]:hidden [&::-webkit-details-marker]:hidden">
                {faq.q}
                <Plus className="h-4 w-4 shrink-0 text-forest transition-transform group-open:rotate-45" />
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-ink/70">{faq.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* CTA final */}
      <section className="bg-ink py-24 text-white">
        <div className="mx-auto max-w-3xl px-6 text-center">
          <h2 className="font-display text-4xl md:text-5xl">
            Une idée de carte ? Posons-la sur papier.
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-white/65">
            Quelques minutes suffisent pour décrire votre besoin. Nos ingénieurs prennent le relais
            et vous répondent avec un plan de conception.
          </p>
          <div className="mt-8 flex flex-col items-center gap-5">
            <CtaLink label="Déposer mon cahier PCB" tone="signal" />
            <Link
              href="/contact"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-sand hover:text-white"
            >
              Parler à un ingénieur
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
