import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@/lib/auth-admin', () => ({
  requireAdmin: vi.fn(),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    pcbProject: { findUnique: vi.fn() },
    pcbComponent: { findMany: vi.fn() },
    pcbNet: { findMany: vi.fn() },
  },
}));

vi.mock('node:fs', () => ({
  existsSync: vi.fn(),
  readFileSync: vi.fn(),
}));

vi.mock('@/lib/pcb/kicad-file-reader', () => ({
  parseKicadPcb: vi.fn(),
}));

import { requireAdmin } from '@/lib/auth-admin';
import { prisma } from '@/lib/prisma';
import { existsSync, readFileSync } from 'node:fs';
import { parseKicadPcb } from '@/lib/pcb/kicad-file-reader';
import { GET } from './route';

const PROJECT_ID = 'cmxcgfelq00002ofc4sty18if';

function makeRequest() {
  return new NextRequest(`http://localhost/api/pcb/board/render?projectId=${PROJECT_ID}`);
}

function mockAdmin() {
  vi.mocked(requireAdmin).mockResolvedValue({ role: 'ADMIN' } as never);
}

function mockProject(kicadFilePath: string | null) {
  vi.mocked(prisma.pcbProject.findUnique).mockResolvedValue({
    id: PROJECT_ID,
    kicadFilePath,
  } as never);
}

function mockParsedBoard() {
  vi.mocked(parseKicadPcb).mockReturnValue({
    version: 20241229,
    generator: 'pcbnew',
    origin: { x: 0, y: 0 },
    dimensions: { width: 100, height: 50 },
    components: [
      {
        library: 'lib',
        name: 'R_0603',
        reference: 'R1',
        value: '10k',
        x: 1,
        y: 2,
        rotation: 0,
        layer: 'F.Cu',
      },
    ],
  } as never);
}

describe('GET /api/pcb/board/render — fallback board DESIGN1', () => {
  const infoSpy = vi.spyOn(console, 'info').mockImplementation(() => {});

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    mockAdmin();
  });

  it('1. charge le board DESIGN1 via fallback quand kicadFilePath est null et board existant', async () => {
    mockProject(null);
    vi.mocked(prisma.pcbComponent.findMany).mockResolvedValue([
      { reference: 'R1', footprint: 'lib:R_0603' },
    ] as never);
    vi.mocked(prisma.pcbNet.findMany).mockResolvedValue([
      { name: 'NET1', pins: ['R1', 'LED1'] },
    ] as never);
    vi.mocked(existsSync).mockImplementation((p: string) => p.includes('pcb-boards'));
    vi.mocked(readFileSync).mockReturnValue('(kicad_pcb)');
    mockParsedBoard();

    const res = await GET(makeRequest());

    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; components: unknown[]; nets: unknown[] };
    expect(body.ok).toBe(true);
    expect(Array.isArray(body.components)).toBe(true);
    expect(body.components.length).toBeGreaterThan(0);
    expect(Array.isArray(body.nets)).toBe(true);
    expect(body.nets.length).toBeGreaterThan(0);
    expect(infoSpy).toHaveBeenCalledWith('[PCB:BOARD] fallback design1 board', { projectId: PROJECT_ID });
  });

  it('2. utilise le chemin explicite (nominal) et ne déclenche pas le fallback', async () => {
    const explicit = 'C:\\projets\\carte.kicad_pcb';
    mockProject(explicit);
    vi.mocked(prisma.pcbComponent.findMany).mockResolvedValue([
      { reference: 'R1', footprint: 'lib:R_0603' },
    ] as never);
    vi.mocked(prisma.pcbNet.findMany).mockResolvedValue([
      { name: 'NET1', pins: ['R1', 'LED1'] },
    ] as never);
    vi.mocked(existsSync).mockImplementation((p: string) => p.includes('carte'));
    vi.mocked(readFileSync).mockReturnValue('(kicad_pcb)');
    mockParsedBoard();

    const res = await GET(makeRequest());

    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; components: unknown[]; nets: unknown[] };
    expect(body.ok).toBe(true);
    expect(body.components.length).toBeGreaterThan(0);
    expect(infoSpy).not.toHaveBeenCalled();
  });

  it('3. retourne 400 si kicadFilePath est null et board DESIGN1 absent', async () => {
    mockProject(null);

    const res = await GET(makeRequest());

    expect(res.status).toBe(400);
    await expect(res.json()).resolves.toEqual({ error: 'Projet sans fichier KiCad' });
  });

  it('4. fallback nets parser quand DB nets vide', async () => {
    mockProject(null);
    vi.mocked(prisma.pcbComponent.findMany).mockResolvedValue([
      { reference: 'R1', footprint: 'lib:R_0603' },
    ] as never);
    vi.mocked(prisma.pcbNet.findMany).mockResolvedValue([] as never);
    vi.mocked(existsSync).mockImplementation((p: string) => p.includes('pcb-boards'));
    vi.mocked(readFileSync).mockReturnValue('(kicad_pcb)');
    vi.mocked(parseKicadPcb).mockReturnValue({
      version: 20241229,
      generator: 'pcbnew',
      origin: { x: 0, y: 0 },
      dimensions: { width: 100, height: 50 },
      components: [
        {
          library: 'lib',
          name: 'R_0603',
          reference: 'R1',
          value: '10k',
          x: 1,
          y: 2,
          rotation: 0,
          layer: 'F.Cu',
        },
      ],
      nets: [{ name: 'GND', pins: ['R1.1', 'R1.2'] }],
    } as never);

    const res = await GET(makeRequest());
    expect(res.status).toBe(200);
    const body = (await res.json()) as { ok: boolean; nets: Array<{ name: string; pins: string[] }> };
    expect(body.nets).toEqual([{ name: 'GND', pins: ['R1.1', 'R1.2'] }]);
  });
});
