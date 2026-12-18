'use client';

import { useEffect } from 'react';
import type { PipelineStep } from '@/app/admin/pcb/[projectId]/pipeline-steps';
import { PcbPipelineStepper } from './PcbPipelineStepper';
import { usePcbLiveState, type PcbWorkflowMode } from './PcbLiveStateProvider';

export type { PcbWorkflowMode } from './PcbLiveStateProvider';

/**
 * E1 (Option C) : composition des deux systèmes de progression, sans fusion.
 * - « Conception (board) » : wizard-state (nextActionId + validatedSteps) — cliquable.
 * - « Livrables (artefacts) » : PcbPipelineStepper (D10) — recalculé côté serveur.
 *
 * Réserve connue : validatedSteps utilise les ids du PcbWizard
 * (analyze, nets, placement, routing, review), pas ceux de nextActionId.
 * `place`/`route` sont donc mappés sur `placement`/`routing`, et `components`
 * n'a pas d'étape validable (grisée).
 */

const CONCEPTION_STEPS: Array<{
  id: string;
  validatedId: string | null;
  label: string;
  target?: string;
}> = [
  { id: 'analyze', validatedId: 'analyze', label: 'CDC', target: 'card-cdc' },
  { id: 'components', validatedId: null, label: 'Composants' },
  { id: 'nets', validatedId: 'nets', label: 'Nets', target: 'card-sourcing' },
  { id: 'place', validatedId: 'placement', label: 'Placement' },
  { id: 'route', validatedId: 'routing', label: 'Routage', target: 'card-sourcing' },
  { id: 'review', validatedId: 'review', label: 'Vérifications', target: 'card-review' },
];

export function PcbWorkflowBar({
  pipelineSteps,
  onModeChange,
}: {
  pipelineSteps: PipelineStep[];
  onModeChange?: (mode: PcbWorkflowMode) => void;
}) {
  const { state, mode, setMode } = usePcbLiveState();
  const { nextActionId, validatedSteps } = state;
  // E2.1 : le mode Guidé/Expert vit désormais dans PcbLiveStateProvider.
  useEffect(() => {
    onModeChange?.(mode);
  }, [mode, onModeChange]);

  const goTo = (target?: string) => {
    if (!target) return;
    document.getElementById(target)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="space-y-2" data-testid="pcb-workflow-bar">
      <div className="flex justify-end gap-1">
        <button
          type="button"
          data-testid="workflow-mode-guided"
          onClick={() => setMode('guided')}
          className={`rounded px-2 py-0.5 text-[11px] font-medium ${
            mode === 'guided'
              ? 'bg-primary text-primary-foreground'
              : 'bg-muted text-muted-foreground'
          }`}
        >
          Guidé
        </button>
        <button
          type="button"
          data-testid="workflow-mode-expert"
          onClick={() => setMode('expert')}
          className={`rounded px-2 py-0.5 text-[11px] font-medium ${
            mode === 'expert'
              ? 'bg-primary text-primary-foreground'
              : 'bg-muted text-muted-foreground'
          }`}
        >
          Expert
        </button>
      </div>
      <div>
        <div className="mb-1 text-[11px] font-semibold text-muted-foreground">
          Conception (board)
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {CONCEPTION_STEPS.map((step, index) => {
            const active = step.id === nextActionId;
            const validable = step.validatedId !== null;
            const validated = validable && validatedSteps.includes(step.validatedId!);
            return (
              <button
                key={step.id}
                type="button"
                data-testid={`workflow-step-${step.id}`}
                onClick={() => validable && goTo(step.target)}
                title={
                  validable
                    ? step.label
                    : `${step.label} — non validable manuellement (voir réserve validatedSteps)`
                }
                className={`rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors ${
                  validable ? 'cursor-pointer hover:opacity-80' : 'cursor-default opacity-40'
                } ${
                  active
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : validated
                      ? 'bg-emerald-500/15 text-emerald-700'
                      : 'bg-muted text-muted-foreground'
                }`}
              >
                {index + 1}. {step.label}
                {validated ? ' ✓' : ''}
              </button>
            );
          })}
        </div>
      </div>
      <div>
        <div className="mb-1 text-[11px] font-semibold text-muted-foreground">
          Livrables (artefacts)
        </div>
        <PcbPipelineStepper steps={pipelineSteps} />
      </div>
    </div>
  );
}

export default PcbWorkflowBar;
