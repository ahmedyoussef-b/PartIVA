import { Card, CardContent } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { ArrowDownRight, ArrowUpRight, Minus, type LucideIcon } from 'lucide-react';

export type KpiCardVariant = 'default' | 'warning' | 'success' | 'info';
export type KpiCardTrend = 'up' | 'down' | 'neutral';

interface KpiCardProps {
  title: string;
  value: string | number;
  description?: string;
  icon?: LucideIcon;
  trend?: KpiCardTrend;
  className?: string;
  variant?: KpiCardVariant;
}

/**
 * Accent visuel par variante : barre supérieure, pastille d'icône et teinte.
 * Les classes restent tokenisées pour fonctionner en clair comme en sombre.
 */
const VARIANT_META: Record<
  KpiCardVariant,
  { card: string; bar: string; chip: string; value: string }
> = {
  default: {
    card: 'border-border/70 bg-card',
    bar: 'bg-forest dark:bg-emerald-400',
    chip: 'bg-forest/10 text-forest dark:bg-emerald-400/10 dark:text-emerald-400',
    value: 'text-foreground',
  },
  warning: {
    card: 'border-amber-500/25 bg-amber-500/[0.04]',
    bar: 'bg-amber-500',
    chip: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
    value: 'text-amber-600 dark:text-amber-400',
  },
  success: {
    card: 'border-emerald-500/25 bg-emerald-500/[0.04]',
    bar: 'bg-emerald-500',
    chip: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
    value: 'text-emerald-600 dark:text-emerald-400',
  },
  info: {
    card: 'border-sky-500/25 bg-sky-500/[0.04]',
    bar: 'bg-sky-500',
    chip: 'bg-sky-500/15 text-sky-600 dark:text-sky-400',
    value: 'text-sky-600 dark:text-sky-400',
  },
};

const TREND_META: Record<KpiCardTrend, { icon: LucideIcon; className: string; label: string }> = {
  up: {
    icon: ArrowUpRight,
    className: 'text-emerald-600 dark:text-emerald-400',
    label: 'En hausse',
  },
  down: { icon: ArrowDownRight, className: 'text-red-600 dark:text-red-400', label: 'En baisse' },
  neutral: { icon: Minus, className: 'text-muted-foreground', label: 'Stable' },
};

export function KpiCard({
  title,
  value,
  description,
  icon: Icon,
  trend,
  className,
  variant = 'default',
}: KpiCardProps) {
  const meta = VARIANT_META[variant];
  const trendMeta = trend ? TREND_META[trend] : null;
  const TrendIcon = trendMeta?.icon ?? null;

  return (
    <Card
      className={cn(
        'group relative overflow-hidden rounded-2xl transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg',
        meta.card,
        className,
      )}
    >
      <span aria-hidden="true" className={cn('absolute inset-x-0 top-0 h-[3px]', meta.bar)} />
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <p className="font-heading text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
            {title}
          </p>
          {Icon ? (
            <span
              className={cn(
                'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                meta.chip,
              )}
            >
              <Icon className="h-4 w-4" />
            </span>
          ) : null}
        </div>
        <div className="mt-4 flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span
              className={cn(
                'font-heading text-3xl font-bold tracking-tight tabular-nums',
                meta.value,
              )}
            >
              {value}
            </span>
            {trendMeta && TrendIcon ? (
              <span
                className={cn('inline-flex items-center', trendMeta.className)}
                title={trendMeta.label}
                aria-label={trendMeta.label}
              >
                <TrendIcon className="h-4 w-4" />
              </span>
            ) : null}
          </div>
          {description ? <p className="text-xs text-muted-foreground">{description}</p> : null}
        </div>
      </CardContent>
    </Card>
  );
}
