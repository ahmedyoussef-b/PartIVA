import * as React from 'react';
import { cn } from '@/lib/utils';

export type DecorTone = 'forest' | 'signal' | 'ink' | 'sky' | 'amber' | 'rose';

const TONE_TEXT: Record<DecorTone, string> = {
  forest: 'text-forest dark:text-emerald-400',
  signal: 'text-ink dark:text-signal',
  ink: 'text-foreground',
  sky: 'text-sky-600 dark:text-sky-400',
  amber: 'text-amber-600 dark:text-amber-400',
  rose: 'text-rose-600 dark:text-rose-400',
};

const TONE_BG: Record<DecorTone, string> = {
  forest: 'bg-forest dark:bg-emerald-400',
  signal: 'bg-signal',
  ink: 'bg-foreground',
  sky: 'bg-sky-600 dark:bg-sky-400',
  amber: 'bg-amber-500',
  rose: 'bg-rose-500',
};

/** Quatre équerres de repérage, façon cadre de plan technique. */
export function FrameCorners({
  tone = 'forest',
  className,
  size = 'md',
}: {
  tone?: DecorTone;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const dimension = size === 'sm' ? 'h-2.5 w-2.5' : size === 'lg' ? 'h-5 w-5' : 'h-3.5 w-3.5';
  const dot = size === 'sm' ? 'h-1 w-1' : 'h-1.5 w-1.5';
  const color = TONE_TEXT[tone];

  const corners = [
    'left-0 top-0 border-l border-t',
    'right-0 top-0 border-r border-t',
    'left-0 bottom-0 border-l border-b',
    'right-0 bottom-0 border-r border-b',
  ];

  return (
    <span aria-hidden="true" className={cn('pointer-events-none absolute inset-0', className)}>
      {corners.map((position) => (
        <span key={position} className={cn('absolute', position, dimension, color)}>
          <span
            className={cn('absolute rounded-full', dot, TONE_BG[tone])}
            style={{ inset: '-2px' }}
          />
        </span>
      ))}
    </span>
  );
}

/**
 * Cadre décoratif principal : équerres + liseré. Sert d'identité commune
 * aux cartes, panneaux et sections de l'application.
 */
export function PcbFrame({
  children,
  className,
  tone = 'forest',
  corners = true,
  padded = true,
  as: Tag = 'div',
}: {
  children: React.ReactNode;
  className?: string;
  tone?: DecorTone;
  corners?: boolean;
  padded?: boolean;
  as?: 'div' | 'section' | 'article' | 'aside';
}) {
  return (
    <Tag
      className={cn(
        'relative rounded-2xl border border-border/70 bg-card/80',
        padded && 'p-6 sm:p-8',
        className,
      )}
    >
      {corners ? <FrameCorners tone={tone} /> : null}
      {children}
    </Tag>
  );
}

/** Fond « plan de masse » : grille fine + halo, purement décoratif. */
export function Blueprint({
  className,
  tone = 'forest',
  traces = true,
}: {
  className?: string;
  tone?: DecorTone;
  traces?: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn('pointer-events-none absolute inset-0 overflow-hidden', className)}
    >
      <div className="absolute inset-0 bg-blueprint [mask-image:radial-gradient(ellipse_at_center,black,transparent_78%)] opacity-70" />
      <div
        className={cn(
          'absolute -top-24 -right-24 h-72 w-72 rounded-full opacity-15 blur-3xl',
          TONE_BG[tone],
        )}
      />
      {traces ? (
        <TraceLines
          className={cn('absolute inset-0 h-full w-full opacity-[0.16]', TONE_TEXT[tone])}
        />
      ) : null}
    </div>
  );
}

/** Tracés de circuit imprimé (45°), utilisés en filigrane. */
export function TraceLines({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 800 600" fill="none" aria-hidden="true" className={className}>
      <g stroke="currentColor" strokeWidth="1.5" strokeLinecap="square">
        <path d="M-20 120 H140 L200 60 H360 V180 H520 L580 120 H820" />
        <path d="M-20 420 H120 V360 L180 300 H340 V420 H480 L540 480 H820" />
        <path d="M80 620 V500 L140 440 H300" />
        <path d="M620 620 V480 L560 420 H420" />
        <path d="M-20 260 H60 L120 200" />
      </g>
      <g fill="currentColor">
        {[
          [140, 120],
          [360, 60],
          [520, 180],
          [120, 420],
          [340, 300],
          [480, 420],
          [140, 440],
          [560, 420],
        ].map(([cx, cy]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="3.5" />
        ))}
      </g>
    </svg>
  );
}

/** Filet horizontal avec deux pastilles : sépare les blocs avec signature. */
export function TraceRule({
  className,
  tone = 'forest',
}: {
  className?: string;
  tone?: DecorTone;
}) {
  return (
    <div aria-hidden="true" className={cn('flex items-center gap-3', className)}>
      <span className={cn('h-1.5 w-1.5 rounded-full', TONE_BG[tone])} />
      <span className="h-px flex-1 bg-border" />
      <span className="h-px w-8 bg-border" />
      <span className={cn('h-1.5 w-1.5 rounded-full', TONE_BG[tone])} />
    </div>
  );
}

/** Petite étiquette de repère (coordonnées de plan, index de section). */
export function CoordTag({
  children,
  tone = 'forest',
  className,
}: {
  children: React.ReactNode;
  tone?: DecorTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 font-mono text-[10px] font-medium tracking-[0.22em] uppercase',
        TONE_TEXT[tone],
        className,
      )}
    >
      <span className={cn('h-px w-6', TONE_BG[tone])} />
      {children}
    </span>
  );
}
