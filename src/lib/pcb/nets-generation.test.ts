import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  findManyMock,
  deleteManyMock,
  createManyMock,
  projectUpdateMock,
  getLlmCacheAsyncMock,
  setLlmCacheAsyncMock,
  acquireLlmGuardMock,
  hashKeyMock,
  getFootprintPadNumbersMock,
  assignBoardNetsMock,
  normalizeBoardPathMock,
  inferPlacementRoleMock,
  ensurePowerNetsMock,
  validateNetsAgainstFootprintsMock,
  buildElectricalGraphMock,
} = vi.hoisted(() => ({
  findManyMock: vi.fn(),
  deleteManyMock: vi.fn(),
  createManyMock: vi.fn(),
  projectUpdateMock: vi.fn(),
  getLlmCacheAsyncMock: vi.fn(),
  setLlmCacheAsyncMock: vi.fn(),
  acquireLlmGuardMock: vi.fn(),
  hashKeyMock: vi.fn(() => 'hash'),
  getFootprintPadNumbersMock: vi.fn(() => ['1', '2']),
  assignBoardNetsMock: vi.fn(),
  normalizeBoardPathMock: vi.fn((p: string) => p),
  inferPlacementRoleMock: vi.fn(() => 'generic'),
  ensurePowerNetsMock: vi.fn(),
  validateNetsAgainstFootprintsMock: vi.fn(),
  buildElectricalGraphMock: vi.fn(() => ({ nodes: [], edges: [] })),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    pcbNet: {
      findMany: (...a: unknown[]) => findManyMock(...a),
      deleteMany: (...a: unknown[]) => deleteManyMock(...a),
      createMany: (...a: unknown[]) => createManyMock(...a),
    },
    pcbProject: {
      update: (...a: unknown[]) => projectUpdateMock(...a),
    },
  },
}));

vi.mock('@/lib/utils/llm-cache', () => ({
  getLlmCacheAsync: (...a: unknown[]) => getLlmCacheAsyncMock(...a),
  setLlmCacheAsync: (...a: unknown[]) => setLlmCacheAsyncMock(...a),
}));

vi.mock('@/lib/utils/llm-guard', () => ({
  acquireLlmGuard: (...a: unknown[]) => acquireLlmGuardMock(...a),
  hashKey: (...a: unknown[]) => hashKeyMock(...a),
}));

vi.mock('@/lib/pcb/kicad-footprints', () => ({
  getFootprintPadNumbers: (...a: unknown[]) => getFootprintPadNumbersMock(...a),
}));

vi.mock('@/lib/pcb/kicad-bridge', () => ({
  assignBoardNets: (...a: unknown[]) => assignBoardNetsMock(...a),
}));

vi.mock('@/lib/pcb/kicad-path', () => ({
  normalizeBoardPath: (...a: unknown[]) => normalizeBoardPathMock(...a),
}));

vi.mock('@/lib/pcb/placement', () => ({
  inferPlacementRole: (...a: unknown[]) => inferPlacementRoleMock(...a),
}));

vi.mock('@/lib/pcb/netlist-guidance', () => ({
  ensurePowerNets: (...a: unknown[]) => ensurePowerNetsMock(...a),
}));

vi.mock('@/lib/pcb/netlist-validation', () => ({
  validateNetsAgainstFootprints: (...a: unknown[]) => validateNetsAgainstFootprintsMock(...a),
}));

vi.mock('@/lib/net/graph', () => ({
  buildElectricalGraph: (...a: unknown[]) => buildElectricalGraphMock(...a),
}));

import { generateNetsForComponents } from './nets-generation';

describe('generateNetsForComponents - merge conservateur (du)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    acquireLlmGuardMock.mockResolvedValue({ release: vi.fn() });
    setLlmCacheAsyncMock.mockResolvedValue(undefined);
    projectUpdateMock.mockResolvedValue({});
    deleteManyMock.mockResolvedValue({ count: 0 });
    createManyMock.mockResolvedValue({ count: 0 });
    buildElectricalGraphMock.mockReturnValue({ nodes: [], edges: [] });
  });

  it('disjoints: nets board ajoutés, nets manuels conservés (pas de deleteMany global), sourcingCache = union', async () => {
    // Cached path with needsRepair=true
    getLlmCacheAsyncMock.mockResolvedValue({
      nets: [{ name: 'GND', pins: ['U1.1'], source: 'llm', status: 'proposed' }],
    });
    validateNetsAgainstFootprintsMock.mockReturnValue({
      nets: [{ name: 'GND', pins: ['U1.1'] }],
      report: { repaired: false, toVerify: [], droppedPins: [] },
    });
    ensurePowerNetsMock.mockReturnValue({
      nets: [{ name: 'GND', pins: ['U1.1'], source: 'llm', status: 'proposed' }],
      fixedRefs: ['U1'], // needsRepair = true
      warnings: [],
    });
    findManyMock.mockResolvedValue([
      { name: 'SIG_MANUAL', pins: ['R1.1'], source: 'manual', status: 'proposed' },
    ]);

    const res = await generateNetsForComponents([{ reference: 'U1', name: 'MCU' }], {
      source: 'pcb-component',
      persistPcbNet: true,
      projectId: 'proj1',
      assignBoard: false,
      sourcingCache: {},
    });

    // deleteMany scoped to non-manual only (pas global)
    expect(deleteManyMock).toHaveBeenCalledWith({
      where: { projectId: 'proj1', source: { not: 'manual' } },
    });
    // only board/auto net seeded (manual preserved, not recreated)
    expect(createManyMock).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({ projectId: 'proj1', name: 'GND', source: 'llm' }),
      ],
    });
    // sourcingCache.nets = union (manual + seeded)
    expect(projectUpdateMock).toHaveBeenCalled();
    const updateArg = projectUpdateMock.mock.calls[0][0];
    expect(updateArg.data.sourcingCache.nets).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'SIG_MANUAL' }),
        expect.objectContaining({ name: 'GND' }),
      ]),
    );
    expect(res.nets).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'SIG_MANUAL' }),
        expect.objectContaining({ name: 'GND' }),
      ]),
    );
  });

  it('conflit (même pin, noms différents): net manuel conservé, conflit journalisé, pas d ecrasement', async () => {
    getLlmCacheAsyncMock.mockResolvedValue({
      nets: [{ name: 'NET_BOARD', pins: ['U1.1'], source: 'llm', status: 'proposed' }],
    });
    validateNetsAgainstFootprintsMock.mockReturnValue({
      nets: [{ name: 'NET_BOARD', pins: ['U1.1'] }],
      report: { repaired: false, toVerify: [], droppedPins: [] },
    });
    ensurePowerNetsMock.mockReturnValue({
      nets: [{ name: 'NET_BOARD', pins: ['U1.1'], source: 'llm', status: 'proposed' }],
      fixedRefs: ['U1'], // needsRepair = true
      warnings: [],
    });
    findManyMock.mockResolvedValue([
      { name: 'NET_MANUAL', pins: ['U1.1'], source: 'manual', status: 'proposed' },
    ]);

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const res = await generateNetsForComponents([{ reference: 'U1', name: 'MCU' }], {
      source: 'pcb-component',
      persistPcbNet: true,
      projectId: 'proj1',
      assignBoard: false,
      sourcingCache: {},
    });

    // scoped delete only (no global wipe)
    expect(deleteManyMock).toHaveBeenCalledWith({
      where: { projectId: 'proj1', source: { not: 'manual' } },
    });
    // conflicting board net NOT created
    expect(createManyMock).not.toHaveBeenCalled();
    // manual preserved in result/cache
    expect(res.nets).toEqual([expect.objectContaining({ name: 'NET_MANUAL' })]);
    const updateArg = projectUpdateMock.mock.calls[0][0];
    expect(updateArg.data.sourcingCache.nets).toEqual([expect.objectContaining({ name: 'NET_MANUAL' })]);

    // conflict logged
    expect(warnSpy).toHaveBeenCalledWith(
      '[NETS-MERGE] Conflits detectes (net manuel gagne, board non persiste)',
      expect.objectContaining({
        projectId: 'proj1',
        conflicts: [expect.objectContaining({ pin: 'U1.1', boardNet: 'NET_BOARD', manualNet: 'NET_MANUAL' })],
      }),
    );

    warnSpy.mockRestore();
  });
});
