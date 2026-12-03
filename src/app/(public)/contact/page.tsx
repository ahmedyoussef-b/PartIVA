'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { MapPin, Phone, Mail, Clock, Send, CircuitBoard, ArrowUpRight } from 'lucide-react';
import { CoordTag, FrameCorners, PcbFrame, TraceRule } from '@/components/layout/decor';
import { PageHeader, PageShell } from '@/components/layout/page-shell';

const SITES = [
  {
    title: 'PCB Studio — Conception & CAO',
    subtitle: 'Sfax · Atelier principal',
    rows: [
      { icon: MapPin, text: 'Zone Industrielle Poudrière II, Route de Gabès km 3, Sfax, Tunisie' },
      { icon: Phone, text: '+216 74 123 456 / +216 98 765 432' },
      { icon: Mail, text: 'sfax@atelier-pieces.tn' },
      { icon: Clock, text: 'Lun – Sam : 07h30 – 18h00 (astreinte week-end)' },
    ],
  },
  {
    title: 'Bureau Commercial & Dépôt',
    subtitle: 'Tunis · El Ghazela',
    rows: [
      { icon: MapPin, text: 'Parc Technologique El Ghazela, Raoued, Ariana / Tunis' },
      { icon: Phone, text: '+216 71 890 123' },
    ],
  },
];

export default function ContactPage() {
  const [loading, setLoading] = React.useState(false);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      toast.success('Votre message a été transmis à nos ingénieurs atelier.');
    }, 1000);
  };

  return (
    <div className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-blueprint [mask-image:linear-gradient(to_bottom,black,transparent_70%)] opacity-40" />
      <div className="relative container py-14 sm:py-20">
        <PageShell width="wide">
          <PageHeader
            index="01"
            eyebrow="Contact & Atelier"
            title={
              <>
                Parlons de votre
                <br />
                <span className="text-forest italic dark:text-emerald-400">prochaine carte.</span>
              </>
            }
            description="Un projet de carte électronique ou une question sur votre cahier des charges ? Nos ingénieurs vous répondent sous 48 heures ouvrées."
            actions={
              <div className="flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-2 text-xs text-muted-foreground">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Atelier ouvert · réponse sous 48 h
              </div>
            }
          />

          <div className="mt-12 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
            {/* Formulaire */}
            <div className="lg:col-span-7">
              <PcbFrame tone="forest" className="bg-card">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <CoordTag tone="forest">Formulaire atelier</CoordTag>
                    <h2 className="mt-3 font-display text-3xl leading-tight">
                      Envoyez-nous un message
                    </h2>
                    <p className="mt-2 text-sm text-muted-foreground">
                      Décrivez votre besoin : nous revenons vers vous avec une première lecture
                      technique.
                    </p>
                  </div>
                  <span className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-forest/10 text-forest sm:flex dark:bg-emerald-400/10 dark:text-emerald-400">
                    <CircuitBoard className="h-5 w-5" />
                  </span>
                </div>

                <TraceRule className="my-6" tone="forest" />

                <form onSubmit={handleSubmit} className="space-y-5">
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="name">Nom &amp; Prénom</Label>
                      <Input id="name" required placeholder="Ing. Tarek Mejri" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="company">Entreprise / Usine</Label>
                      <Input id="company" required placeholder="Société Industrielle…" />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="email">Email professionnel</Label>
                      <Input id="email" type="email" required placeholder="tarek@usine.tn" />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="phone">Téléphone</Label>
                      <Input id="phone" type="tel" required placeholder="+216 98 000 000" />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="message">Votre besoin ou description de la carte</Label>
                    <Textarea
                      id="message"
                      required
                      placeholder="Précisez la fonction de la carte, les contraintes d’alimentation et la quantité souhaitée…"
                      className="min-h-[140px]"
                    />
                  </div>

                  <Button
                    type="submit"
                    disabled={loading}
                    className="w-full gap-2 rounded-full bg-ink font-semibold text-white hover:bg-forest dark:bg-forest"
                  >
                    <Send className="h-4 w-4" />
                    {loading ? 'Envoi en cours…' : 'Envoyer ma demande'}
                  </Button>
                  <p className="text-center text-[11px] text-muted-foreground">
                    Vos informations restent confidentielles et ne sont jamais partagées.
                  </p>
                </form>
              </PcbFrame>
            </div>

            {/* Coordonnées */}
            <div className="space-y-5 lg:col-span-5">
              {SITES.map((site, index) => (
                <PcbFrame
                  key={site.title}
                  tone={index === 0 ? 'forest' : 'amber'}
                  className="bg-card"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-[10px] tracking-[0.18em] text-muted-foreground uppercase">
                        {site.subtitle}
                      </p>
                      <h3 className="mt-1.5 font-heading text-base font-semibold">{site.title}</h3>
                    </div>
                    <span className="font-mono text-[10px] tracking-[0.2em] text-muted-foreground/60">
                      0{index + 1}
                    </span>
                  </div>
                  <ul className="mt-5 space-y-3.5 text-sm text-muted-foreground">
                    {site.rows.map((row) => {
                      const Icon = row.icon;
                      return (
                        <li key={row.text} className="flex items-start gap-3">
                          <Icon className="mt-0.5 h-4 w-4 shrink-0 text-forest dark:text-emerald-400" />
                          <span className="leading-relaxed">{row.text}</span>
                        </li>
                      );
                    })}
                  </ul>
                </PcbFrame>
              ))}

              {/* Bloc horaires décoratif */}
              <div className="relative overflow-hidden rounded-2xl bg-ink p-6 text-white">
                <FrameCorners tone="signal" size="sm" />
                <div className="absolute inset-0 bg-blueprint-dark opacity-50" />
                <div className="relative">
                  <CoordTag tone="signal">Disponibilité</CoordTag>
                  <p className="mt-3 font-display text-2xl leading-tight">
                    Une urgence de production ?
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-white/60">
                    Ligne directe atelier, 7j/7 pour les arrêts de ligne et les prototypes
                    critiques.
                  </p>
                  <a
                    href="tel:+21627803761"
                    className="mt-4 inline-flex items-center gap-2 rounded-full bg-signal px-4 py-2 text-xs font-bold text-ink transition-transform hover:-translate-y-0.5"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    +216 27 80 37 61
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </PageShell>
      </div>
    </div>
  );
}
