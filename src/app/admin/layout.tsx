'use client';

import * as React from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { AdminSidebar } from '@/components/layout/admin-sidebar';
import { NotificationBell } from '@/components/layout/notification-bell';
import { ThemeToggle } from '@/components/layout/theme-toggle';
import { SidebarProvider, SidebarInset, SidebarTrigger } from '@/components/ui/sidebar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useAppMode } from '@/lib/app-mode';
import { useSession, signOut } from '@/lib/auth-client';
import { ShieldAlert, ArrowLeft, Lock, LogOut } from 'lucide-react';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { isTauri } = useAppMode();
  const { data: session, isPending } = useSession();

  // T4.7 (V8-D-14) — auth par la session Better Auth (plus le keyring).
  const isAdmin = (session?.user as { role?: string } | undefined)?.role === 'ADMIN';
  const isLoading = isPending;

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center" data-testid="admin-layout-loading" aria-busy="true">
        <div className="text-sm text-muted-foreground">Chargement…</div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/20 p-4">
        <Card className="w-full max-w-2xl border-border/80 shadow-2xl">
          <CardHeader className="pb-2 text-center">
            <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-600">
              <ShieldAlert className="h-8 w-8" />
            </div>
            <div className="mb-2 flex justify-center">
              <Badge variant="outline" className="border-amber-500/30 text-amber-600">
                Accès Restreint
              </Badge>
            </div>
            <CardTitle className="text-2xl font-black tracking-tight">
              Poste de Contrôle Atelier
            </CardTitle>
            <CardDescription className="mx-auto mt-1 max-w-lg text-sm leading-relaxed">
              Cette section est réservée aux techniciens et administrateurs habilités.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-6 pt-2">
            <div className="space-y-3 rounded-xl border border-border p-4 text-xs text-muted-foreground">
              <div className="flex items-center gap-2 font-semibold text-foreground">
                <Lock className="h-4 w-4 text-primary" />
                Règles d&rsquo;accès :
              </div>
              <ul className="list-inside list-disc space-y-2">
                <li>
                  <strong className="text-foreground">Mode Web Public :</strong> Réservé aux
                  clients.
                </li>
                <li>
                  <strong className="text-foreground">Espace Client Permanent :</strong> Dépôt et
                  suivi de cahiers PCB.
                </li>
                <li>
                  <strong className="text-foreground">Mode Hybride Tauri / Admin :</strong> Poste
                  atelier complet.
                </li>
              </ul>
            </div>

            <div className="flex flex-col justify-center gap-3 sm:flex-row">
              <Link href="/">
                <Button variant="outline" className="w-full gap-2 sm:w-auto">
                  <ArrowLeft className="h-4 w-4" />
                  Retour à l&rsquo;Accueil Public
                </Button>
              </Link>
              <Link href="/login">
                <Button className="w-full gap-2 font-semibold shadow-md sm:w-auto">
                  Se connecter
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // P7.14 — Espace de travail PCB immersif : plein écran, sans sidebar ni header.
  const STATIC_PCB_SEGMENTS = new Set(['projets', 'nouveau', 'bibliotheque', 'requirements']);
  const pcbSegs = pathname.split('/');
  const isPcbWorkspace =
    pcbSegs.length === 4 &&
    pcbSegs[1] === 'admin' &&
    pcbSegs[2] === 'pcb' &&
    !STATIC_PCB_SEGMENTS.has(pcbSegs[3] ?? '');

  if (isPcbWorkspace) {
    return <div className="h-screen w-full overflow-hidden bg-background">{children}</div>;
  }

  return (
    <SidebarProvider>
      <AdminSidebar />
      <SidebarInset>
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-2 border-b border-border bg-sand px-3 text-ink sm:gap-3 sm:px-6 dark:bg-card dark:text-foreground">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <SidebarTrigger />
            <div className="flex min-w-0 items-center gap-2">
              <span className="truncate font-heading text-sm font-semibold text-foreground sm:hidden">
                Admin
              </span>
              <span className="hidden truncate font-heading text-sm font-semibold text-foreground sm:inline lg:hidden">
                Poste de Contrôle
              </span>
              <span className="hidden truncate font-heading text-sm font-semibold text-foreground lg:inline">
                Poste de Contrôle Atelier
              </span>
              <Badge
                variant="outline"
                className="hidden border-tech-primary/40 font-mono text-[10px] text-tech-primary lg:inline-flex"
              >
                {isTauri ? 'Hybride Tauri • Atelier Local' : 'Mode Web Admin'}
              </Badge>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <NotificationBell />
            <ThemeToggle />
            <div className="flex items-center gap-2.5 sm:border-l sm:border-border sm:pl-4">
              <div className="flex h-8 w-8 items-center justify-center rounded-full border border-emerald-500/30 bg-emerald-50 text-xs font-bold text-emerald-600 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-400">
                ADM
              </div>
              <span className="hidden text-xs font-medium text-muted-foreground lg:inline">
                {isTauri ? 'Admin (Tauri)' : session?.user?.name || 'Admin'}
              </span>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                await signOut();
                router.push('/login');
              }}
              className="h-8 gap-1.5 px-2 text-xs text-muted-foreground hover:text-foreground sm:px-3"
              title="Déconnexion"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Déconnexion</span>
            </Button>
          </div>
        </header>

        <main className="relative flex-1 overflow-y-auto bg-background">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-blueprint [mask-image:linear-gradient(to_bottom,black,transparent_55%)] opacity-25"
          />
          <div className="relative mx-auto w-full max-w-[1440px] px-4 py-5 sm:px-5 md:px-8 md:py-8">
            {children}
          </div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
