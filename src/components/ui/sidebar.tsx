'use client';

import * as React from 'react';
import { usePathname } from 'next/navigation';
import { PanelLeft } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SidebarContextValue {
  open: boolean;
  setOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  /** Tiroir mobile (indépendant du repli desktop). */
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
  /** `true` si les libellés doivent être visibles (desktop déplié ou tiroir mobile). */
  expanded: boolean;
}

const SidebarContext = React.createContext<SidebarContextValue | undefined>(undefined);

export function useSidebar() {
  const context = React.useContext(SidebarContext);
  if (!context) {
    throw new Error('useSidebar must be used within a SidebarProvider');
  }
  return context;
}

export function SidebarProvider({
  defaultOpen = true,
  children,
  className,
}: {
  defaultOpen?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  const [open, setOpen] = React.useState(defaultOpen);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const pathname = usePathname();

  // Ferme le tiroir mobile à chaque navigation.
  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMobileOpen(false);
  }, [pathname]);

  // Verrouille le scroll de fond et ferme sur Échap quand le tiroir est ouvert.
  React.useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen]);

  const toggleSidebar = React.useCallback(() => {
    const isMobile =
      typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches;
    if (isMobile) {
      setMobileOpen((value) => !value);
    } else {
      setOpen((value) => !value);
    }
  }, []);

  return (
    <SidebarContext.Provider
      value={{
        open,
        setOpen,
        toggleSidebar,
        mobileOpen,
        setMobileOpen,
        expanded: open || mobileOpen,
      }}
    >
      <div className={cn('flex min-h-screen w-full bg-background', className)}>{children}</div>
    </SidebarContext.Provider>
  );
}

export function Sidebar({
  className,
  children,
  ref,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { ref?: React.Ref<HTMLDivElement> }) {
  const { open, mobileOpen, setMobileOpen } = useSidebar();

  return (
    <>
      {/* Voile mobile */}
      <div
        aria-hidden="true"
        onClick={() => setMobileOpen(false)}
        className={cn(
          'fixed inset-0 z-40 bg-ink/50 backdrop-blur-sm transition-opacity duration-300 md:hidden',
          mobileOpen ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
      />

      <aside
        ref={ref}
        className={cn(
          'z-30 flex shrink-0 flex-col border-r bg-card/60 text-card-foreground backdrop-blur transition-all duration-300 ease-in-out',
          // Desktop : colonne repliable, pleine hauteur.
          'md:sticky md:top-0 md:h-screen md:translate-x-0',
          open ? 'md:w-64' : 'md:w-16',
          // Mobile : tiroir hors-écran, ouvert via le bouton du header.
          'max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:z-50 max-md:h-full max-md:w-72 max-md:shadow-2xl',
          mobileOpen ? 'max-md:translate-x-0' : 'max-md:-translate-x-full',
          // Empêche le débordement d'icônes lorsqu'on rétracte la barre.
          'min-w-0',
          className,
        )}
        {...props}
      >
        {children}
      </aside>
    </>
  );
}

export function SidebarHeader({
  className,
  ref,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { ref?: React.Ref<HTMLDivElement> }) {
  return (
    <div
      ref={ref}
      className={cn('flex h-16 items-center gap-3 border-b px-4 font-semibold', className)}
      {...props}
    />
  );
}

export function SidebarContent({
  className,
  ref,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { ref?: React.Ref<HTMLDivElement> }) {
  return (
    <div
      ref={ref}
      className={cn('flex-1 space-y-1 overflow-y-auto px-3 py-4', className)}
      {...props}
    />
  );
}

export function SidebarFooter({
  className,
  ref,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { ref?: React.Ref<HTMLDivElement> }) {
  return <div ref={ref} className={cn('flex items-center border-t p-3', className)} {...props} />;
}

export function SidebarMenu({
  className,
  ref,
  ...props
}: React.HTMLAttributes<HTMLUListElement> & { ref?: React.Ref<HTMLUListElement> }) {
  return <ul ref={ref} className={cn('flex flex-col gap-1', className)} {...props} />;
}

export function SidebarMenuItem({
  className,
  ref,
  ...props
}: React.LiHTMLAttributes<HTMLLIElement> & { ref?: React.Ref<HTMLLIElement> }) {
  return <li ref={ref} className={cn('list-none min-w-0', className)} {...props} />;
}

interface SidebarMenuButtonProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  active?: boolean;
  asChild?: boolean;
}

export function SidebarMenuButton({
  className,
  active,
  children,
  href,
  ref,
  ...props
}: SidebarMenuButtonProps & { ref?: React.Ref<HTMLAnchorElement> }) {
  const { open } = useSidebar();

  return (
    <a
      ref={ref}
      href={href}
      className={cn(
        'flex items-center rounded-lg text-sm font-medium transition-colors',
        'h-10',
        open
          ? 'w-full gap-2 px-3 justify-start'
          : 'w-10 mx-auto p-0 justify-center',
        active
          ? 'bg-accent font-semibold text-accent-foreground shadow-xs'
          : 'text-muted-foreground',
        // Empêche le débordement d'icônes en mode barre rétractée.
        'min-w-0',
        className,
      )}
      {...props}
    >
      {children}
    </a>
  );
}

export function SidebarInset({
  className,
  ref,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { ref?: React.Ref<HTMLDivElement> }) {
  return (
    <div
      ref={ref}
      className={cn('flex min-w-0 flex-1 flex-col overflow-hidden', className)}
      {...props}
    />
  );
}

export function SidebarTrigger({
  className,
  ref,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { ref?: React.Ref<HTMLButtonElement> }) {
  const { toggleSidebar, mobileOpen, open } = useSidebar();
  return (
    <button
      ref={ref}
      type="button"
      onClick={toggleSidebar}
      aria-expanded={mobileOpen || open}
      className={cn(
        'inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground',
        className,
      )}
      {...props}
    >
      <PanelLeft className="h-4 w-4" />
      <span className="sr-only">Basculer la navigation</span>
    </button>
  );
}
