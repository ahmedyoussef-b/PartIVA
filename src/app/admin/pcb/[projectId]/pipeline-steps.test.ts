import { describe, expect, it } from 'vitest';
import type { Design1 } from '@/lib/pcb/design/types';
import type { Gerber1 } from '@/lib/pcb/fab/types';
import { computePipelineSteps, type ComputePipelineStepsInput } from './pipeline-steps';

const baseInput: ComputePipelineStepsInput = {
  cdcReady: true,
  cdcMissing: [],
  requirementsValidated: true,
  requirementsCount: 3,
  design: null,
  gerber: null,
  projectId: 'p1',
};

const design = (status: Design1['status']): Design1 => ({ status } as unknown as Design1);

const gerber = (
  status: Gerber1['status'],
  verdict?: 'VERT' | 'ROUGE',
): Gerber1 =>
  ({
    status,
    validation: verdict ? { verdict } : undefined,
  }) as unknown as Gerber1;

describe('computePipelineSteps — assistant guidé CDC → Gerber', () => {
  it('1. CDC bloqué → toutes les étapes bloquées', () => {
    const steps = computePipelineSteps({
      ...baseInput,
      cdcReady: false,
      cdcMissing: ['validation'],
      requirementsValidated: false,
      requirementsCount: 0,
    });
    expect(steps.map((s) => s.status)).toEqual([
      'blocked',
      'blocked',
      'blocked',
      'blocked',
      'blocked',
    ]);
    expect(steps[0]?.reason).toContain('validation');
  });

  it('2. CDC + Compilation faits, DESIGN1 absent → Conception active, suite bloquée', () => {
    const steps = computePipelineSteps(baseInput);
    expect(steps.map((s) => s.status)).toEqual([
      'done',
      'done',
      'active',
      'blocked',
      'blocked',
    ]);
  });

  it('3. DESIGN1 rejected → Conception bloquée', () => {
    const steps = computePipelineSteps({ ...baseInput, design: design('rejected') });
    expect(steps[2]?.status).toBe('blocked');
    expect(steps[2]?.reason).toContain('DESIGN1 rejeté');
  });

  it('4. GERBER1 VERT → Gerber prêt fait, tout fait', () => {
    const steps = computePipelineSteps({
      ...baseInput,
      design: design('validated'),
      gerber: gerber('validated', 'VERT'),
    });
    expect(steps.map((s) => s.status)).toEqual(['done', 'done', 'done', 'done', 'done']);
  });

  it('5. GERBER1 ROUGE → Gerber prêt bloqué', () => {
    const steps = computePipelineSteps({
      ...baseInput,
      design: design('validated'),
      gerber: gerber('validated', 'ROUGE'),
    });
    expect(steps[4]?.status).toBe('blocked');
    expect(steps[4]?.reason).toContain('ROUGE');
  });

  it('6. href corrects par étape', () => {
    const steps = computePipelineSteps({
      ...baseInput,
      design: design('validated'),
      gerber: gerber('validated', 'VERT'),
    });
    expect(steps.map((s) => s.href)).toEqual([
      '#card-cdc',
      '#card-proposals',
      '/admin/pcb/p1/design',
      '/admin/pcb/p1/fab',
      '/admin/pcb/p1/fab',
    ]);
  });
});
