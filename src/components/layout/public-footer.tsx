'use client';

import * as React from 'react';
import Link from 'next/link';
import { Cog, MapPin, Phone, Mail, Clock, ShieldCheck } from 'lucide-react';

export function PublicFooter() {
  return (
    <footer className="border-t border-ink/10 bg-sand text-ink">
      <div className="container py-14">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand info */}
          <div className="space-y-4 lg:col-span-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-ink text-white shadow-sm">
                <Cog className="h-5 w-5 stroke-[2.2]" />
              </div>
              <div>
                <span className="text-base font-bold tracking-tight">PartIVA PCB Studio</span>
                <span className="block font-mono text-[11px] text-ink/65 uppercase">
                  Conception électronique & fabrication
                </span>
              </div>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-ink/65">
              Studio spécialisé dans la conception de cartes électroniques : cahier des charges,
              sélection des composants, schémas, routage contrôlé et dossier de fabrication prêt
              pour votre fabricant.
            </p>
            <div className="flex items-center gap-2 text-xs text-ink/65">
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
              <span>Contrôles DRC/ERC • Devis et export fabrication</span>
            </div>
          </div>

          {/* Navigation Client Web */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold">Navigation Web Public</h4>
            <ul className="space-y-2 text-sm text-ink/65">
              <li>
                <Link href="/" className="transition-colors hover:text-forest">
                  Accueil
                </Link>
              </li>
              <li>
                <Link href="/contact" className="transition-colors hover:text-forest">
                  Contact & Atelier
                </Link>
              </li>
              <li>
                <Link href="/login" className="transition-colors hover:text-forest">
                  Espace Client Permanent
                </Link>
              </li>
              <li>
                <Link href="/register" className="transition-colors hover:text-forest">
                  Inscription Client Permanent
                </Link>
              </li>
            </ul>
          </div>

          {/* Atelier Contact */}
          <div className="space-y-3">
            <h4 className="text-sm font-semibold">Atelier & Logistique</h4>
            <div className="space-y-2 text-sm text-ink/65">
              <div className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-forest" />
                <span>Zone Industrielle, Sousse & Sfax, Tunisie</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4 shrink-0 text-forest" />
                <span>+216 27 80 37 61</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 shrink-0 text-forest" />
                <span>contact@partiva.tn</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 shrink-0 text-forest" />
                <span>Lun - Sam : 07h30 - 18h00 (Urgences 24/7)</span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-ink/10 pt-6 text-xs text-ink/65 sm:flex-row">
          <p>
            © {new Date().getFullYear()} PartIVA Atelier. Mode Web Public. Tous droits réservés.
          </p>
          <div className="flex items-center gap-6">
            <Link href="/contact" className="transition-colors hover:text-forest">
              Mentions Légales
            </Link>
            <Link href="/contact" className="transition-colors hover:text-forest">
              Politique de Confidentialité
            </Link>
            <Link href="/contact" className="transition-colors hover:text-forest">
              Conditions Générales de Vente
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
