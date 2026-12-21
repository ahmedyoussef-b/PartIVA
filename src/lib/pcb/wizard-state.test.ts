import { beforeEach, describe, expect, it, vi } from 'vitest';

const findProject = vi.fn();
const findValidations = vi.fn();
const existsSync = vi.fn();
const getDesign = vi.fn();

vi.mock('@/lib/prisma', () => ({
  prisma: {
    pcbProject: { findUnique: (...a: unknown[]) => findProject(...a) },
    pcbWizardValidation: { findMany: (...a: unknown[]) => findValidations(...a) },
  },
}));
vi.mock('node:fs', () => ({
  existsSync: (...a: unknown[]) => existsSync(...a),
  readFileSync: vi.fn(),
}));
vi.mock('./simulation', () => ({
  analyzeRealState: () => ({ isCompliant: true, violations: [] }),
}));
vi.mock('./design/design-store', () => ({
  getDesign: (...a: unknown[]) => getDesign(...a),
}));

import { computeWizardState } from './wizard-state';

const baseProject = {
  id: 'p1',
  status: 'draft',
  kicadFilePath: null,
  components: [],
  nets: [],
  sourcingCache: null,
};

describe('computeWizardState - gating CDC', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    findValidations.mockResolvedValue([]);
    existsSync.mockReturnValue(false);
    getDesign.mockResolvedValue(null);
  });

  it('un seul bloc rempli ne vaut pas CDC valide', async () => {
    findProject.mockResolvedValue({
      ...baseProject,
      requirements: [
        { category: 'usage', key: 'usage_type', value: 'prototype', status: 'confirmed' },
      ],
    });
    const state = await computeWizardState('p1');
    expect(state?.cdcValidated).toBe(false);
    expect(state?.nextActionId).toBe('analyze');
  });

  it('le statut requirements_validated avec exigences confirmees ouvre le layout', async () => {
    const categories = [
      'usage',
      'function',
      'processing',
      'mechanical',
      'manufacturing',
      'quality',
    ];
    findProject.mockResolvedValue({
      ...baseProject,
      status: 'requirements_validated',
      requirements: categories.map((category) => ({
        category,
        key: `${category}_key`,
        value: 'valeur',
        status: 'confirmed',
      })),
    });
    const state = await computeWizardState('p1');
    expect(state?.cdcValidated).toBe(true);
    expect(state?.nextActionId).toBe('components');
  });
});

describe('computeWizardState - gating placement deterministe', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    findValidations.mockResolvedValue([]);
    existsSync.mockReturnValue(false);
  });

  it('design absent/illisible => designComponentsCount=0, allComponentsValidated=false', async () => {
    findProject.mockResolvedValue({
      ...baseProject,
      components: [{ reference: 'U1', status: 'validated' }],
      requirements: [],
    });
    getDesign.mockResolvedValue(null);

    const state = await computeWizardState('p1');
    expect(state?.designComponentsCount).toBe(0);
    expect(state?.validatedComponentsCount).toBe(1);
    expect(state?.allComponentsValidated).toBe(false);
  });

  it('design present + tous les composants valides => allComponentsValidated=true', async () => {
    findProject.mockResolvedValue({
      ...baseProject,
      components: [
        { reference: 'U1', status: 'validated' },
        { reference: 'R1', status: 'validated' },
      ],
      requirements: [],
    });
    getDesign.mockResolvedValue({
      netlist: { components: [{ ref: 'U1' }, { ref: 'R1' }] },
    });

    const state = await computeWizardState('p1');
    expect(state?.designComponentsCount).toBe(2);
    expect(state?.validatedComponentsCount).toBe(2);
    expect(state?.allComponentsValidated).toBe(true);
  });

  it('design present + validation partielle => allComponentsValidated=false', async () => {
    findProject.mockResolvedValue({
      ...baseProject,
      components: [
        { reference: 'U1', status: 'validated' },
        { reference: 'R1', status: 'proposed' },
      ],
      requirements: [],
    });
    getDesign.mockResolvedValue({
      netlist: { components: [{ ref: 'U1' }, { ref: 'R1' }] },
    });

    const state = await computeWizardState('p1');
    expect(state?.designComponentsCount).toBe(2);
    expect(state?.validatedComponentsCount).toBe(1);
    expect(state?.allComponentsValidated).toBe(false);
  });

  it('designComponentsCount=0 => allComponentsValidated=false (fallback explicite)', async () => {
    findProject.mockResolvedValue({
      ...baseProject,
      components: [{ reference: 'U1', status: 'validated' }],
      requirements: [],
    });
    getDesign.mockResolvedValue({ netlist: { components: [] } });

    const state = await computeWizardState('p1');
    expect(state?.designComponentsCount).toBe(0);
    expect(state?.allComponentsValidated).toBe(false);
  });
});
