import { beforeEach, describe, expect, it, vi } from 'vitest';
import path from 'node:path';
import os from 'node:os';

const { mockGetDesign, mockSearchRag, mockDetectKicadCli, mockRunKicadCli, mockPrismaFindUnique, mockStoreGerber, mockGerberDir, mockExistsSync, mockReaddirSync, mockReadFileSync, mockMkdir, mockWriteFile } = vi.hoisted(() => ({
  mockGetDesign: vi.fn(),
  mockSearchRag: vi.fn(),
  mockDetectKicadCli: vi.fn(),
  mockRunKicadCli: vi.fn(),
  mockPrismaFindUnique: vi.fn(),
  mockStoreGerber: vi.fn(async (g: unknown) => g),
  mockGerberDir: vi.fn(),
  mockExistsSync: vi.fn(() => false),
  mockReaddirSync: vi.fn(() => []),
  mockReadFileSync: vi.fn(() => ''),
  mockMkdir: vi.fn(async () => undefined),
  mockWriteFile: vi.fn(async () => undefined),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: { pcbProject: { findUnique: mockPrismaFindUnique } },
}));
vi.mock('@/lib/pcb/design/design-store', () => ({ getDesign: mockGetDesign }));
vi.mock('@/lib/rag/store', () => ({ searchRag: mockSearchRag }));
vi.mock('@/lib/pcb/kicad-cli-adapter', () => ({
  detectKicadCli: mockDetectKicadCli,
  runKicadCli: mockRunKicadCli,
}));
vi.mock('./fab-store', () => ({
  storeGerber: mockStoreGerber,
  gerberDir: mockGerberDir,
}));
vi.mock('node:fs', async () => {
  const actual = await vi.importActual<typeof import('node:fs')>('node:fs');
  return {
    ...actual,
    existsSync: mockExistsSync,
    readdirSync: mockReaddirSync,
    readFileSync: mockReadFileSync,
    promises: { ...actual.promises, mkdir: mockMkdir, writeFile: mockWriteFile },
  };
});
vi.mock('node:fs/promises', () => ({
  default: { mkdir: mockMkdir, writeFile: mockWriteFile },
  mkdir: mockMkdir,
  writeFile: mockWriteFile,
}));

import { generateGerber } from './fab-engine';

const DESIGN = {
  projectId: 'proj1',
  projectName: 'Test Board',
  generatedAt: '2026-12-19T00:00:00.000Z',
  kicadPcbPath: null,
  netlist: {
    components: [
      { ref: 'U1', name: 'MCU', value: 'STM32', footprint: 'QFN-32' },
      { ref: 'R1', name: 'Res', value: '10k', footprint: '0402' },
    ],
    nets: [{ name: 'GND' }, { name: 'VCC' }],
  },
  placement: {
    board: { layers: 2 },
    components: [
      { ref: 'U1', xMm: 10, yMm: 10, rotationDeg: 0, side: 'top' },
      { ref: 'R1', xMm: 20, yMm: 10, rotationDeg: 90, side: 'top' },
    ],
  },
};

describe('generateGerber', () => {
  beforeEach(() => {
    mockGetDesign.mockReset();
    mockSearchRag.mockReset();
    mockDetectKicadCli.mockReset();
    mockRunKicadCli.mockReset();
    mockPrismaFindUnique.mockReset();
    mockStoreGerber.mockClear();
    mockGerberDir.mockReset();
    mockExistsSync.mockReset();
    mockReaddirSync.mockReset();
    mockReadFileSync.mockReset();
    mockMkdir.mockClear();
    mockWriteFile.mockClear();

    mockGerberDir.mockReturnValue(path.join(os.tmpdir(), 'partiva-fab-test-proj1'));
    mockExistsSync.mockReturnValue(false); // no jar, no board
    mockDetectKicadCli.mockResolvedValue(null); // no kicad-cli => placeholder
    mockPrismaFindUnique.mockResolvedValue({ kicadFilePath: null });
    mockSearchRag.mockResolvedValue([]);
  });

  it('génère les artefacts FAB (fallback placeholder) sans KiCad/Freerouting', async () => {
    mockGetDesign.mockResolvedValue(DESIGN);

    const gerber = await generateGerber('proj1', 'JLCPCB');

    expect(mockGetDesign).toHaveBeenCalledWith('proj1');
    expect(mockStoreGerber).toHaveBeenCalledTimes(1);
    expect(gerber.projectId).toBe('proj1');
    expect(gerber.manufacturer).toBe('JLCPCB');
    expect(gerber.routing.status).toBe('skipped');
    expect(gerber.routing.mode).toBe('not_run');

    // BOM / CPL content
    expect(gerber.bom.items).toHaveLength(2);
    expect(gerber.bom.csv).toContain('Reference,Value,Description,Quantity,Footprint');
    expect(gerber.bom.csv).toContain('U1');
    expect(gerber.cpl.items).toHaveLength(2);
    expect(gerber.cpl.csv).toContain('Designator,Mid X (mm),Mid Y (mm),Rotation,Layer');

    // files manifest
    const names = gerber.files.map((f) => f.name);
    expect(names).toEqual(expect.arrayContaining(['proj1-gerber1.zip', 'bom.csv', 'cpl.csv', 'drc-report.json']));

    // written artifacts: zip + drc-report.json
    const writePaths = mockWriteFile.mock.calls.map((c: unknown[]) => String(c[0]));
    expect(writePaths.some((p: string) => p.endsWith('proj1-gerber1.zip'))).toBe(true);
    expect(writePaths.some((p: string) => p.endsWith('drc-report.json'))).toBe(true);

    // drc report written as JSON
    const drcCall = mockWriteFile.mock.calls.find((c: unknown[]) => String(c[0]).endsWith('drc-report.json'));
    expect(drcCall).toBeTruthy();
    const report = JSON.parse(String(drcCall![1]));
    expect(report.projectId).toBe('proj1');
    expect(report.realExport).toBe(false);
    expect(Array.isArray(report.checks)).toBe(true);
  });

  it('échoue explicitement si DESIGN1 absent', async () => {
    mockGetDesign.mockResolvedValue(null);
    await expect(generateGerber('missing', 'JLCPCB')).rejects.toThrow(/DESIGN1 introuvable/);
    expect(mockStoreGerber).not.toHaveBeenCalled();
  });
});
