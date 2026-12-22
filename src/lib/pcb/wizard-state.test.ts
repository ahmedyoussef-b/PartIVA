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
const analyzeRealState = vi.fn(() => ({ isCompliant: true, violations: [] }));
vi.mock('./simulation', () => ({
  analyzeRealState: (...a: unknown[]) => analyzeRealState(...a),
}));
vi.mock('./design/design-store', () => ({
  getDesign: (...a: unknown[]) => getDesign(...a),
}));
const resolveNetsForAnalysis = vi.fn();
vi.mock('./nets-source', () => ({
  resolveNetsForAnalysis: (...a: unknown[]) => resolveNetsForAnalysis(...a),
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
    resolveNetsForAnalysis.mockResolvedValue([]);
    analyzeRealState.mockReturnValue({ isCompliant: true, violations: [] });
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
    getDesign.mockResolvedValue(null);
    resolveNetsForAnalysis.mockResolvedValue([]);
    analyzeRealState.mockReturnValue({ isCompliant: true, violations: [] });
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

describe('computeWizardState - fallback nets parser (D-NETS-FROM-BOARD complément)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    findValidations.mockResolvedValue([]);
    existsSync.mockReturnValue(false);
    getDesign.mockResolvedValue(null);
    analyzeRealState.mockReturnValue({ isCompliant: true, violations: [] });
  });

  it('DB vide + board présent => analyzeRealState reçoit les nets résolus (fallback parser)', async () => {
    findProject.mockResolvedValue({
      ...baseProject,
      kicadFilePath: 'data/pcb-work/p1/carte-test.kicad_pcb',
      components: [{ reference: 'U1', footprint: 'TO-220-3_Vertical', status: 'validated' }],
      nets: [],
      requirements: [],
    });
    resolveNetsForAnalysis.mockResolvedValue([
      { name: 'GND', pins: [{ componentId: 'U1', pinName: '3' }], vias: [] },
      { name: 'VCC', pins: [{ componentId: 'U1', pinName: '1' }], vias: [] },
    ]);

    const state = await computeWizardState('p1');

    expect(resolveNetsForAnalysis).toHaveBeenCalledWith({
      nets: [],
      kicadFilePath: 'data/pcb-work/p1/carte-test.kicad_pcb',
    });
    expect(analyzeRealState).toHaveBeenCalledWith(
      [{ id: 'U1', footprint: 'TO-220-3_Vertical' }],
      [
        { name: 'GND', pins: [{ componentId: 'U1', pinName: '3' }], vias: [] },
        { name: 'VCC', pins: [{ componentId: 'U1', pinName: '1' }], vias: [] },
      ],
    );
    // Les compteurs DB restent basés sur project.nets (DB), pas sur le fallback parser.
    expect(state?.netsCount).toBe(0);
    expect(state?.heuristicNets).toBe(0);
  });

  it('DB nets présents => resolveNetsForAnalysis reçoit les nets DB (priorité DB)', async () => {
    findProject.mockResolvedValue({
      ...baseProject,
      kicadFilePath: 'data/pcb-work/p1/carte-test.kicad_pcb',
      components: [{ reference: 'U1', footprint: 'TO-220-3_Vertical', status: 'validated' }],
      nets: [{ name: 'GND', pins: [{ componentId: 'U1', pinName: '3' }], source: 'manual' }],
      requirements: [],
    });
    resolveNetsForAnalysis.mockResolvedValue([
      { name: 'GND', pins: [{ componentId: 'U1', pinName: '3' }], vias: [] },
    ]);

    const state = await computeWizardState('p1');

    expect(resolveNetsForAnalysis).toHaveBeenCalledWith({
      nets: [{ name: 'GND', pins: [{ componentId: 'U1', pinName: '3' }] }],
      kicadFilePath: 'data/pcb-work/p1/carte-test.kicad_pcb',
    });
    expect(state?.netsCount).toBe(1);
  });
});
