'use client';

import Link from 'next/link';
import type { PipelineStep } from '@/app/admin/pcb/[projectId]/pipeline-steps';

const STATUS_CLASSES: Record<PipelineStep['status'], string> = {
  done: 'border border-emerald-500/30 bg-emerald-500/15 text-emerald-700',
  active: 'bg-primary text-primary-foreground shadow-sm ring-2 ring-primary/20',
  blocked: 'border border-red-200 bg-red-50 text-red-700',
};

const LABEL_CLASSES: Record<PipelineStep['status'], string> = {
  done: 'text-emerald-700',
  active: 'font-semibold text-foreground',
  blocked: 'text-muted-foreground',
};

export function PcbPipelineStepper({ steps }: { steps: PipelineStep[] }) {
  const activeStep = steps.find((step) => step.status === 'active');
  const firstBlocked = steps.find((step) => step.status === 'blocked');
  const allDone = steps.length > 0 && steps.every((step) => step.status === 'done');
  const target = activeStep ?? firstBlocked;

  return (
    <div data-testid="pcb-pipeline-stepper" className="flex flex-wrap items-center gap-3 rounded border border-border bg-card p-3">
      <div className="flex flex-1 flex-wrap items-center gap-1.5 overflow-x-auto">
        {steps.map((step, index) => (
          <div key={step.id} className="flex shrink-0 items-center gap-1.5" title={step.reason}>
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${STATUS_CLASSES[step.status]}`}
            >
              {step.status === 'done' ? '✓' : index + 1}
            </span>
            <span className={`text-xs ${LABEL_CLASSES[step.status]}`}>{step.label}</span>
            {index < steps.length - 1 && (
              <span
                className={`mx-1 h-px w-3 shrink-0 ${step.status === 'done' ? 'bg-emerald-500/50' : 'bg-border'}`}
              />
            )}
          </div>
        ))}
      </div>

      {allDone ? (
        <span className="shrink-0 rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-800">
          Flux complet
        </span>
      ) : target?.href ? (
        activeStep ? (
          <Link
            href={target.href}
            className="shrink-0 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
          >
            Continuer
          </Link>
        ) : (
          <button
            type="button"
            disabled
            title={target.reason}
            className="shrink-0 cursor-not-allowed rounded-full border px-3 py-1.5 text-xs font-semibold text-muted-foreground opacity-60"
          >
            Continuer
          </button>
        )
      ) : null}
    </div>
  );
}

export default PcbPipelineStepper;
