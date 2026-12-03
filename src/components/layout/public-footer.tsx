'use client';

import * as React from 'react';
import Link from 'next/link';
import { CircuitBoard, MapPin, Phone, Mail, Clock, ShieldCheck, ArrowUpRight } from 'lucide-react';

const NAV_LINKS = [
  { href: '/', label: 'Accueil' },
  { href: '/contact', label: 'Contact & Atelier' },
  { href: '/login', label: 'Espace Client Permanent' },
  { href: '/register', label: 'Inscription Client Permanent' },
];

const LEGAL_LINKS = [
  { href: '/contact', label: 'Mentions légales' },
  { href: '/contact', label: 'Politique de confidentialité' },
  { href: '/contact', label: 'Conditions générales de vente' },
];

export function PublicFooter() {
  return (
    <footer className="relative border-t border-ink/10 bg-sand text-ink dark:border-border dark:bg-background dark:text-foreground">
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-forest/50 to-transparent"
      />
      <div className="container py-14">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-12">
          {/* Marque */}
          <div className="space-y-5 lg:col-span-5">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink text-white shadow-sm dark:bg-forest">
                <CircuitBoard className="h-5 w-5 stroke-[2]" />
              </span>
              <div>
                <span className="font-heading text-base font-bold tracking-tight">
                  PartIVA PCB Studio
                </span>
                <span className="mt-0.5 block font-mono text-[10px] tracking-[0.18em] text-ink/60 uppercase dark:text-muted-foreground">
                  Conception électronique &amp; fabrication
                </span>
              </div>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-ink/65 dark:text-muted-foreground">
              Studio spécialisé dans la conception de cartes électroniques : cahier des charges,
              sélection des composants, schémas, routage contrôlé et dossier de fabrication prêt
              pour votre fabricant.
            </p>
            <div className="inline-flex items-center gap-2 rounded-full border border-forest/20 bg-forest/5 px-3 py-1.5 text-xs font-medium text-forest dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-400">
              <ShieldCheck className="h-4 w-4" />
              Contrôles DRC/ERC · Devis et export fabrication
            </div>
          </div>

          {/* Navigation */}
          <div className="space-y-4 lg:col-span-3">
            <h4 className="font-mono text-[10px] font-semibold tracking-[0.2em] text-ink/45 uppercase dark:text-muted-foreground">
              Navigation
            </h4>
            <ul className="space-y-2.5 text-sm">
              {NAV_LINKS.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="group inline-flex items-center gap-1.5 text-ink/70 transition-colors hover:text-forest dark:text-muted-foreground dark:hover:text-emerald-400"
                  >
                    {link.label}
                    <ArrowUpRight className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-100" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Atelier */}
          <div className="space-y-4 lg:col-span-4">
            <h4 className="font-mono text-[10px] font-semibold tracking-[0.2em] text-ink/45 uppercase dark:text-muted-foreground">
              Atelier &amp; logistique
            </h4>
            <ul className="space-y-3 text-sm text-ink/70 dark:text-muted-foreground">
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-forest dark:text-emerald-400" />
                <span>Zone Industrielle, Sousse &amp; Sfax, Tunisie</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-forest dark:text-emerald-400" />
                <a href="tel:+21627803761" className="transition-colors hover:text-forest">
                  +216 27 80 37 61
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-forest dark:text-emerald-400" />
                <a href="mailto:contact@partiva.tn" className="transition-colors hover:text-forest">
                  contact@partiva.tn
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-forest dark:text-emerald-400" />
                <span>Lun – Sam : 07h30 – 18h00 (urgences 24/7)</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-ink/10 pt-6 text-xs text-ink/55 sm:flex-row dark:border-border dark:text-muted-foreground">
          <p>
            © {new Date().getFullYear()} PartIVA Atelier. Mode Web Public. Tous droits réservés.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
            {LEGAL_LINKS.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                className="transition-colors hover:text-forest"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
