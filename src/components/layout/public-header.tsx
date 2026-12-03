'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { CircuitBoard, Phone, ArrowRight, Menu, X, UserCheck, Sparkles } from 'lucide-react';
import { ThemeToggle } from '@/components/layout/theme-toggle';

// En mode Web public, accès réservé à 2 pages uniquement : Accueil et Contact & Atelier
const NAV_ITEMS = [
  { href: '/', label: 'Accueil' },
  { href: '/contact', label: 'Contact & Atelier' },
];

export function PublicHeader() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  return (
    <header className="sticky top-0 z-50 w-full border-b border-ink/10 bg-sand/90 text-ink backdrop-blur-md dark:border-border dark:bg-background/90 dark:text-foreground">
      {/* Filet signature */}
      <div
        aria-hidden="true"
        className="h-[3px] w-full bg-gradient-to-r from-forest via-signal to-forest"
      />

      {/* Bandeau atelier */}
      <div className="hidden border-b border-ink/10 bg-ink/[0.03] md:block dark:border-border dark:bg-muted/40">
        <div className="container flex h-8 items-center justify-between text-[11px] text-ink/60 dark:text-muted-foreground">
          <div className="flex items-center gap-5">
            <span className="flex items-center gap-2 font-medium text-ink dark:text-foreground">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-forest opacity-60" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-forest" />
              </span>
              Studio PCB · Conception électronique · Sousse &amp; Sfax
            </span>
            <span className="h-3 w-px bg-ink/15 dark:bg-border" />
            <a
              href="tel:+21627803761"
              className="flex items-center gap-1.5 transition-colors hover:text-forest"
            >
              <Phone className="h-3 w-3 text-forest" /> +216 27 80 37 61
            </a>
          </div>
          <span className="font-mono text-[10px] tracking-[0.16em] uppercase">
            Dépôt de cahier PCB · Réponse sous 48 h
          </span>
        </div>
      </div>

      {/* Navigation principale */}
      <div className="container flex h-[68px] items-center justify-between gap-4">
        <Link href="/" className="group flex items-center gap-3">
          <span className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-ink text-white shadow-sm transition-transform group-hover:-rotate-3 dark:bg-forest">
            <CircuitBoard className="h-5 w-5 stroke-[2]" />
            <span
              aria-hidden="true"
              className="absolute -right-0.5 -bottom-0.5 h-2 w-2 rounded-full border-2 border-sand bg-signal dark:border-background"
            />
          </span>
          <span className="flex flex-col leading-none">
            <span className="font-heading text-[15px] font-bold tracking-tight">PartIVA</span>
            <span className="mt-1 font-mono text-[10px] tracking-[0.22em] text-forest uppercase dark:text-emerald-400">
              PCB Studio
            </span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 rounded-full border border-ink/10 bg-white/50 p-1 md:flex dark:border-border dark:bg-card/60">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'rounded-full px-4 py-1.5 text-[13px] font-medium transition-all',
                  active
                    ? 'bg-ink text-white shadow-sm dark:bg-forest'
                    : 'text-ink/65 hover:bg-ink/5 hover:text-ink dark:text-muted-foreground dark:hover:bg-muted dark:hover:text-foreground',
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 sm:flex">
          <ThemeToggle />
          <Link href="/login">
            <Button variant="ghost" size="sm" className="gap-1.5 font-medium">
              <UserCheck className="h-4 w-4" />
              Connexion Client
            </Button>
          </Link>
          <Link href="/register">
            <Button
              size="sm"
              className="gap-2 rounded-full bg-ink px-4 font-semibold text-white hover:bg-forest dark:bg-forest dark:hover:bg-emerald-600"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Devenir Client Permanent
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <ThemeToggle />
          <button
            type="button"
            className="rounded-lg border border-ink/10 p-2 text-ink dark:border-border dark:text-foreground"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Menu"
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Tiroir mobile */}
      {mobileMenuOpen && (
        <div className="border-t border-ink/10 bg-sand px-4 py-5 md:hidden dark:border-border dark:bg-background">
          <nav className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={cn(
                  'rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  pathname === item.href
                    ? 'bg-ink text-white dark:bg-forest'
                    : 'text-ink/75 hover:bg-ink/5 dark:text-muted-foreground dark:hover:bg-muted',
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="mt-4 flex flex-col gap-2 border-t border-ink/10 pt-4 dark:border-border">
            <Link href="/login" onClick={() => setMobileMenuOpen(false)}>
              <Button variant="outline" className="w-full gap-2">
                <UserCheck className="h-4 w-4" />
                Connexion Client
              </Button>
            </Link>
            <Link href="/register" onClick={() => setMobileMenuOpen(false)}>
              <Button className="w-full gap-2 rounded-full bg-ink font-semibold text-white hover:bg-forest dark:bg-forest">
                Devenir Client Permanent <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
