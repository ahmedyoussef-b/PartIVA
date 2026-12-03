import * as React from 'react';
import { cn } from '@/lib/utils';
import { CoordTag, type DecorTone } from '@/components/layout/decor';

const WIDTHS = {
  narrow: 'max-w-3xl',
  default: 'max-w-5xl',
  wide: 'max-w-6xl',
  full: 'max-w-[1500px]',
} as const;

/** Conteneur de page commun : largeur, gouttières et rythme vertical. */
export function PageShell({
  children,
  className,
  width = 'default',
}: {
  children: React.ReactNode;
  className?: string;
  width?: keyof typeof WIDTHS;
}) {
  return <div className={cn('mx-auto w-full', WIDTHS[width], className)}>{children}</div>;
}

/** En-tête de page : repère, titre éditorial, description et actions. */
export function PageHeader({
  eyebrow,
  index,
  title,
  description,
  actions,
  tone = 'forest',
  className,
}: {
  eyebrow?: string;
  index?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  tone?: DecorTone;
  className?: string;
}) {
  return (
    <header className={cn('relative', className)}>
      {(eyebrow || index) && (
        <CoordTag tone={tone}>{[index, eyebrow].filter(Boolean).join(' · ')}</CoordTag>
      )}
      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <h1 className="font-display text-4xl leading-[1.02] tracking-tight text-foreground sm:text-5xl">
          {title}
        </h1>
        {actions ? (
          <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
        ) : null}
      </div>
      {description ? (
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          {description}
        </p>
      ) : null}
    </header>
  );
}

/** Titre de section, avec index de plan optionnel. */
export function SectionHeading({
  index,
  eyebrow,
  title,
  description,
  align = 'left',
  tone = 'forest',
  className,
}: {
  index?: string;
  eyebrow?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  align?: 'left' | 'center';
  tone?: DecorTone;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'relative',
        align === 'center' ? 'mx-auto max-w-3xl text-center' : 'max-w-3xl',
        className,
      )}
    >
      {(eyebrow || index) && (
        <CoordTag tone={tone} className={align === 'center' ? 'justify-center' : undefined}>
          {[index, eyebrow].filter(Boolean).join(' · ')}
        </CoordTag>
      )}
      <h2 className="mt-4 font-display text-3xl leading-[1.05] tracking-tight text-foreground sm:text-4xl md:text-[2.75rem]">
        {title}
      </h2>
      {description ? (
        <p
          className={cn(
            'mt-4 text-sm leading-relaxed text-muted-foreground sm:text-base',
            align === 'center' && 'mx-auto max-w-2xl',
          )}
        >
          {description}
        </p>
      ) : null}
    </div>
  );
}
