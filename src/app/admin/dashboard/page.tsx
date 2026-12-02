'use client';

import * as React from 'react';
import { getDashboard } from '@/lib/data-client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { KpiCard } from '@/components/shared/kpi-card';
import AuthGuard from '@/lib/auth-guard';
import {
  ArrowRight,
  Cpu,
  Inbox,
  Layers,
  CheckCircle2,
  Gauge,
  PackageCheck,
  Plus,
} from 'lucide-react';
import Link from 'next/link';
import { mapRequestToUi, type MappedRequest } from '@/lib/utils/request-mappers';

interface KpiData {
  totalPcbProjects?: number;
  pendingPcbRequests?: number;
  validatedRequirements?: number;
  drcCleanCount?: number;
  averageRoutingScore?: number;
  fabricationExports?: number;
  lastUpdated?: string;
}

function AdminDashboardPageContent() {
  const [requests, setRequests] = React.useState<MappedRequest[]>([]);
  const [kpi, setKpi] = React.useState<KpiData | null>(null);
  const [kpiLoading, setKpiLoading] = React.useState(true);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let mounted = true;

    async function fetchData() {
      try {
        const [dashboardData, kpiRes] = await Promise.all([
          getDashboard(),
          fetch('/api/dashboard/kpi', { cache: 'no-store' }),
        ]);

        const { requests: reqs } = dashboardData;
        if (!mounted) return;
        setRequests((reqs ?? []).map(mapRequestToUi));

        if (kpiRes.ok) {
          const data = (await kpiRes.json()) as KpiData;
          if (mounted) setKpi(data);
        }
      } catch (error) {
        console.error('[DASHBOARD:UI] Failed to fetch dashboard:', error);
        if (mounted) setRequests([]);
      } finally {
        if (mounted) {
          setKpiLoading(false);
          setLoading(false);
        }
      }
    }

    fetchData();
    return () => {
      mounted = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="text-sm text-muted-foreground">Chargement...</div>
      </div>
    );
  }

  const kpis = [
    {
      title: 'Projets PCB',
      value: kpi?.totalPcbProjects ?? 0,
      description: 'Cahiers des charges suivis',
      icon: Cpu,
      variant: 'default' as const,
    },
    {
      title: 'Demandes PCB en attente',
      value: kpi?.pendingPcbRequests ?? 0,
      description: 'À qualifier',
      icon: Inbox,
      variant: 'warning' as const,
    },
    {
      title: 'Exigences validées',
      value: kpi?.validatedRequirements ?? 0,
      description: 'CDC confirmées',
      icon: Layers,
      variant: 'success' as const,
    },
    {
      title: 'Routages sans violation',
      value: kpi?.drcCleanCount ?? 0,
      description: 'Plateaux DRC propre',
      icon: CheckCircle2,
      variant: 'success' as const,
    },
    {
      title: 'Score de routage moyen',
      value: `${kpi?.averageRoutingScore ?? 0}/100`,
      description: 'Qualité des routages',
      icon: Gauge,
      variant: 'info' as const,
    },
    {
      title: 'Exports fabrication',
      value: kpi?.fabricationExports ?? 0,
      description: 'Versions générées',
      icon: PackageCheck,
      variant: 'default' as const,
    },
  ];

  return (
    <div data-testid="dashboard-content" className="mx-auto max-w-7xl space-y-8">
      <div>
        <h1 className="font-heading text-2xl font-bold tracking-tight text-foreground">
          Poste de Contrôle PCB
        </h1>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Cahiers des charges, routages et exports d&apos;un coup d&apos;œil.
        </p>
      </div>

      <section>
        <Button asChild variant="outline" className="h-auto justify-start gap-3 p-4">
          <Link href="/admin/pcb/nouveau">
            <Plus className="h-5 w-5" />
            <span className="text-sm font-semibold">Nouveau cahier des charges PCB</span>
          </Link>
        </Button>
      </section>

      <section className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {kpis.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} data-testid="kpi-card" data-kpi-title={item.title}>
                <KpiCard
                  title={item.title}
                  value={kpiLoading ? '—' : item.value}
                  description={item.description}
                  icon={Icon}
                  variant={item.variant}
                />
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Activité récente</CardTitle>
          </CardHeader>
          <CardContent>
            {requests.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucune demande récente.</p>
            ) : (
              <ul className="divide-y divide-gray-100">
                {requests.slice(0, 5).map((request) => (
                  <li
                    key={request.id}
                    className="flex items-center justify-between gap-4 py-2 text-sm"
                  >
                    <Link
                      href={`/admin/demandes/${request.id}`}
                      className="truncate font-medium hover:underline"
                    >
                      {request.partDescription}
                    </Link>
                    <span className="shrink-0 text-xs text-muted-foreground">{request.status}</span>
                  </li>
                ))}
              </ul>
            )}
            <Link
              href="/admin/demandes"
              className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              Voir toutes les demandes
              <ArrowRight className="h-3 w-3" />
            </Link>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <AuthGuard>
      <AdminDashboardPageContent />
    </AuthGuard>
  );
}
