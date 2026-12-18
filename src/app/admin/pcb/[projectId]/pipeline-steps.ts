import type { Design1 } from '@/lib/pcb/design/types';
import type { Gerber1 } from '@/lib/pcb/fab/types';

export type PipelineStepId = 'cdc' | 'compile' | 'design' | 'fab' | 'gerber';
export type PipelineStepStatus = 'done' | 'active' | 'blocked';

export interface PipelineStep {
  id: PipelineStepId;
  label: string;
  status: PipelineStepStatus;
  reason?: string;
  href?: string;
}

export interface ComputePipelineStepsInput {
  cdcReady: boolean;
  cdcMissing: string[];
  requirementsValidated: boolean;
  requirementsCount: number;
  design: Design1 | null;
  gerber: Gerber1 | null;
  projectId: string;
}

export function computePipelineSteps(input: ComputePipelineStepsInput): PipelineStep[] {
  const {
    cdcReady,
    cdcMissing,
    requirementsValidated,
    requirementsCount,
    design,
    gerber,
    projectId,
  } = input;

  const compileDone = requirementsValidated && requirementsCount > 0;

  const cdcStatus: PipelineStepStatus = cdcReady ? 'done' : 'blocked';
  const compileStatus: PipelineStepStatus = compileDone
    ? 'done'
    : cdcReady
      ? 'active'
      : 'blocked';

  let designStatus: PipelineStepStatus;
  let designReason: string | undefined;
  if (design) {
    if (design.status === 'validated') designStatus = 'done';
    else if (design.status === 'draft') designStatus = 'active';
    else {
      designStatus = 'blocked';
      designReason = 'DESIGN1 rejeté';
    }
  } else if (compileDone) {
    designStatus = 'active';
  } else {
    designStatus = 'blocked';
    designReason = 'Compilation incomplète';
  }

  let fabStatus: PipelineStepStatus;
  let fabReason: string | undefined;
  if (gerber) {
    if (gerber.status === 'validated') fabStatus = 'done';
    else if (gerber.status === 'draft') fabStatus = 'active';
    else {
      fabStatus = 'blocked';
      fabReason = 'GERBER1 rejeté';
    }
  } else if (designStatus === 'done') {
    fabStatus = 'active';
  } else {
    fabStatus = 'blocked';
    fabReason = 'DESIGN1 non validé';
  }

  let gerberStatus: PipelineStepStatus;
  let gerberReason: string | undefined;
  if (gerber && gerber.validation?.verdict === 'VERT') {
    gerberStatus = 'done';
  } else if (gerber && gerber.validation?.verdict === 'ROUGE') {
    gerberStatus = 'blocked';
    gerberReason = 'Validation GERBER1 ROUGE';
  } else if (fabStatus === 'done') {
    gerberStatus = 'active';
  } else {
    gerberStatus = 'blocked';
    gerberReason = 'GERBER1 non validé';
  }

  return [
    {
      id: 'cdc',
      label: 'CDC',
      status: cdcStatus,
      reason: cdcReady ? undefined : cdcMissing.join(', ') || 'CDC incomplet',
      href: '#card-cdc',
    },
    {
      id: 'compile',
      label: 'Compilation',
      status: compileStatus,
      reason: compileStatus === 'blocked' ? 'CDC incomplet' : undefined,
      href: '#card-proposals',
    },
    {
      id: 'design',
      label: 'Conception (DESIGN1)',
      status: designStatus,
      reason: designReason,
      href: `/admin/pcb/${projectId}/design`,
    },
    {
      id: 'fab',
      label: 'Pose/Routage (GERBER1)',
      status: fabStatus,
      reason: fabReason,
      href: `/admin/pcb/${projectId}/fab`,
    },
    {
      id: 'gerber',
      label: 'Gerber prêt',
      status: gerberStatus,
      reason: gerberReason,
      href: `/admin/pcb/${projectId}/fab`,
    },
  ];
}
