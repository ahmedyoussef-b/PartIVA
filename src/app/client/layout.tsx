import * as React from 'react';
import { ClientSidebar } from '@/components/layout/client-sidebar';
import { SidebarProvider, SidebarInset, SidebarTrigger } from '@/components/ui/sidebar';
import { NotificationBell } from '@/components/layout/notification-bell';
import { ThemeToggle } from '@/components/layout/theme-toggle';
import { Badge } from '@/components/ui/badge';

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider>
      <ClientSidebar />
      <SidebarInset>
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-2 border-b border-border bg-sand px-3 text-ink sm:gap-3 sm:px-6 dark:bg-card dark:text-foreground">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <SidebarTrigger />
            <div className="flex min-w-0 items-center gap-2">
              <span className="truncate font-heading text-sm font-semibold text-foreground sm:hidden">
                Client
              </span>
              <span className="hidden truncate font-heading text-sm font-semibold text-foreground sm:inline">
                Espace Client
              </span>
              <Badge
                variant="outline"
                className="hidden border-tech-primary/40 font-mono text-[10px] text-tech-primary lg:inline-flex"
              >
                Compte Industriel Actif
              </Badge>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <NotificationBell />
            <ThemeToggle />
            <div className="flex items-center gap-2.5 sm:border-l sm:border-border sm:pl-4">
              <div className="flex h-8 w-8 items-center justify-center rounded-full border border-tech-primary/30 bg-tech-primary/10 text-xs font-bold text-tech-primary">
                MB
              </div>
              <span className="hidden text-xs font-medium text-muted-foreground lg:inline">
                M. Ben Salem
              </span>
            </div>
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
