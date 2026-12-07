'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { signOut } from '@/lib/auth-client';
import {
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  useSidebar,
} from '@/components/ui/sidebar';
import {
  Download,
  LayoutDashboard,
  CircuitBoard,
  FileSpreadsheet,
  Settings,
  Cog,
  LogOut,
  ExternalLink,
  X,
  Database,
  BookOpen,
  Package,
} from 'lucide-react';

/** Navigation PCB-only : plus aucune entrée vers les parcours « pièces ». */
const ADMIN_NAV = [
  { href: '/admin/dashboard', label: 'Vue d’ensemble', icon: LayoutDashboard },
  { href: '/admin/pcb', label: 'PCB Studio', icon: CircuitBoard },
  { href: '/admin/audit', label: 'Journal d’Audit', icon: FileSpreadsheet },
  { href: '/admin/parametres', label: 'Paramètres', icon: Settings },
  { href: '/admin/desktop-downloads', label: 'Téléchargements', icon: Download },
  { href: '/admin/BDD', label: 'BDD', icon: Database },
  { href: '/admin/magasin', label: 'Magasin', icon: Package },
  { href: '/admin/rag', label: 'RAG', icon: BookOpen },
];

export function AdminSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { expanded, setMobileOpen } = useSidebar();

  const handleLogout = async () => {
    await signOut();
    router.push('/login');
  };

  return (
    <Sidebar className="border-r border-border bg-sand text-foreground dark:bg-card">
      <SidebarHeader className="border-b border-border">
        <Link href="/admin/dashboard" className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-tech-primary shadow-tech-glow">
            <Cog className="h-5 w-5 text-white" />
          </div>
          {expanded && (
            <div className="flex flex-col">
              <span className="font-heading text-sm leading-none font-bold tracking-tight text-foreground">
                PartIVA
              </span>
              <span className="mt-1 font-mono text-[9px] tracking-wider text-muted-foreground uppercase">
                Atelier Admin
              </span>
            </div>
          )}
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Fermer le menu"
          className="ml-auto inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground md:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </SidebarHeader>

      <SidebarContent className="py-4">
        <div className="px-3 pb-2">
          {expanded && (
            <span className="px-2 text-[10px] font-semibold tracking-[0.18em] text-muted-foreground uppercase">
              Opérations
            </span>
          )}
        </div>
        <SidebarMenu className="px-2">
          {ADMIN_NAV.map((item) => {
            const active =
              pathname === item.href ||
              (item.href !== '/admin/dashboard' && pathname.startsWith(item.href));
            const Icon = item.icon;

            return (
              <SidebarMenuItem key={item.href}>
                <SidebarMenuButton
                  href={item.href}
                  active={active}
                  title={item.label}
                  className="group h-9 gap-2.5 rounded-full px-2.5 text-foreground/70 transition-all hover:bg-accent hover:text-foreground data-[active=true]:bg-tech-primary data-[active=true]:text-white data-[active=true]:shadow-tech-glow"
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {expanded && <span className="flex-1 truncate text-sm">{item.label}</span>}
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
        </SidebarMenu>
      </SidebarContent>

      <SidebarFooter className="border-t border-border">
        <div className="flex w-full flex-col gap-1 px-2 py-2">
          <Link
            href="/"
            className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            title="Aller sur le site public"
          >
            <ExternalLink className="h-4 w-4 shrink-0" />
            {expanded && <span>Voir le site public</span>}
          </Link>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-rose-600 transition-colors hover:bg-rose-500/10 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-500/20 dark:hover:text-rose-300"
            title="Déconnexion"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {expanded && <span>Déconnexion</span>}
          </button>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
