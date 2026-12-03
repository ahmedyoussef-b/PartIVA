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
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-ink/10 bg-sand/95 px-6 text-ink shadow-tech-sm backdrop-blur-md dark:border-border dark:bg-background/95 dark:text-foreground">
          <div className="flex items-center gap-3">
            <SidebarTrigger />
            <div className="flex items-center gap-2">
              <span className="font-heading text-sm font-semibold text-foreground">
                Espace Client
              </span>
              <Badge
                variant="outline"
                className="border-tech-primary/40 font-mono text-[10px] text-tech-primary"
              >
                Compte Industriel Actif
              </Badge>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <NotificationBell />
            <ThemeToggle />
            <div className="flex items-center gap-2.5 border-l border-border pl-4">
              <div className="flex h-8 w-8 items-center justify-center rounded-full border border-tech-primary/30 bg-tech-primary/10 text-xs font-bold text-tech-primary">
                MB
              </div>
              <span className="hidden text-xs font-medium text-muted-foreground sm:inline">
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
          <div className="relative mx-auto w-full max-w-[1440px] px-5 py-6 md:px-8 md:py-8">
            {children}
          </div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
