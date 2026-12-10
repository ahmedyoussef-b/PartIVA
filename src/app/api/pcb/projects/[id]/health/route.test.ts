import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/auth-admin', () => ({ requireAdmin: vi.fn() }));
vi.mock('@/lib/pcb/wizard-state', () => ({ computeWizardState: vi.fn() }));
vi.mock('@/lib/pcb/design/design-store', () => ({ getDesign: vi.fn() }));
vi.mock('@/lib/pcb/kicad-file-reader', () => ({ parseKicadPcb: vi.fn() }));
vi.mock('@/lib/pcb/board-design-diff', () => ({ diffBoardVsDesign: vi.fn() }));
vi.mock('@/lib/prisma', () => ({
  prisma: {
    pcbRoutingAttempt: { count: vi.fn(), findMany: vi.fn() },
  },
}));
vi.mock('@/lib/pcb/kicad-path', () => ({ normalizeBoardPath: vi.fn() }));
vi.mock('node:fs', () => ({ existsSync: vi.fn(), readFileSync: vi.fn() }));

import { requireAdmin } from '@/lib/auth-admin';
import { prisma } from '@/lib/prisma';
import { computeWizardState } from '@/lib/pcb/wizard-state';
import { getDesign } from '@/lib/pcb/design/design-store';
import { parseKicadPcb } from '@/lib/pcb/kicad-file-reader';
import { diffBoardVsDesign } from '@/lib/pcb/board-design-diff';
import { normalizeBoardPath } from '@/lib/pcb/kicad-path';
import { existsSync, readFileSync } from 'node:fs';
import { GET } from './route';

const PARAMS = { params: Promise.resolve({ id: 'proj-1' }) };
const BOARD = '/abs/board.kicad_pcb';

function get() {
  return GET(new Request('http://localhost/api/pcb/projects/proj-1/health'), PARAMS);
}

function wizard(overrides: Record<string, unknown> = {}) {
  return {
    inDb: false,
    onDisk: false,
    footprints: 0,
    tracks: 0,
    drcViolations: 0,
    compliant: true,
    kicadFilePath: null,
    ...overrides,
  } as never;
}

describe('GET /api/pcb/projects/[id]/health', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAdmin).mockResolvedValue({ role: 'ADMIN' } as never);
    vi.mocked(computeWizardState).mockResolvedValue(null);
    vi.mocked(getDesign).mockResolvedValue(null);
    vi.mocked(normalizeBoardPath).mockReturnValue(BOARD);
    vi.mocked(existsSync).mockReturnValue(false);
    vi.mocked(readFileSync).mockReturnValue('fake' as never);
    vi.mocked(parseKicadPcb).mockReturnValue({ components: [] } as never);
    vi.mocked(diffBoardVsDesign).mockReturnValue({
      missing: [],
      extra: [],
      mismatches: [],
    });
    vi.mocked(prisma.pcbRoutingAttempt.count).mockResolvedValue(0);
    vi.mocked(prisma.pcbRoutingAttempt.findMany).mockResolvedValue([]);
  });

  it('1. projet absent -> 404', async () => {
    vi.mocked(computeWizardState).mockResolvedValue(null);

    const res = await get();

    expect(res.status).toBe(404);
    await expect(res.json()).resolves.toEqual({ error: 'Projet introuvable' });
  });

  it('2. board absent, DRC 0 compliant, routage 0, design absent', async () => {
    vi.mocked(computeWizardState).mockResolvedValue(wizard());

    const res = await get();

    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({
      ok: true,
      board: { inDb: false, onDisk: false, footprints: 0, tracks: 0, status: 'absent' },
      drc: { violations: 0, compliant: true, status: 'ok' },
      routing: { attempts: 0, lastTracks: null, lastViolations: null, status: 'pending' },
      design1: { status: 'absent' },
    });
  });

  it('3. board chargé, DRC 2, design désynchronisé', async () => {
    vi.mocked(computeWizardState).mockResolvedValue(
      wizard({
        inDb: true,
        onDisk: true,
        footprints: 8,
        tracks: 12,
        drcViolations: 2,
        compliant: false,
        kicadFilePath: BOARD,
      }),
    );
    vi.mocked(existsSync).mockReturnValue(true);
    vi.mocked(readFileSync).mockReturnValue('fake' as never);
    vi.mocked(parseKicadPcb).mockReturnValue({
      components: [{ reference: 'R1', value: '1k', name: 'R_0805', library: 'Device' }],
    } as never);
    vi.mocked(getDesign).mockResolvedValue({
      netlist: { components: [] },
    } as never);
    vi.mocked(diffBoardVsDesign).mockReturnValue({
      missing: ['R2'],
      extra: [],
      mismatches: [],
    });

    const res = await get();

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.board.status).toBe('loaded');
    expect(body.drc.status).toBe('errors');
    expect(body.routing.status).toBe('pending');
    expect(body.design1.status).toBe('desynced');
    expect(diffBoardVsDesign).toHaveBeenCalledWith(
      { netlist: { components: [] } },
      {
        components: [
          { reference: 'R1', value: '1k', footprint: 'Device:R_0805', libName: 'Device' },
        ],
      },
    );
  });

  it('4. routage 1 tentative, 12 tracks, 0 violation -> ok', async () => {
    vi.mocked(computeWizardState).mockResolvedValue(
      wizard({
        inDb: true,
        onDisk: true,
        footprints: 8,
        tracks: 12,
        drcViolations: 0,
        compliant: true,
        kicadFilePath: BOARD,
      }),
    );
    vi.mocked(prisma.pcbRoutingAttempt.count).mockResolvedValue(1);
    vi.mocked(prisma.pcbRoutingAttempt.findMany).mockResolvedValue([
      { tracks: 12, violations: 0 },
    ] as never);

    const res = await get();

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.routing.status).toBe('ok');
    expect(body.routing.attempts).toBe(1);
    expect(body.routing.lastTracks).toBe(12);
    expect(body.routing.lastViolations).toBe(0);
  });

  it('5. board chargé + DESIGN1 synchronisé -> synced', async () => {
    vi.mocked(computeWizardState).mockResolvedValue(
      wizard({
        inDb: true,
        onDisk: true,
        footprints: 8,
        tracks: 12,
        drcViolations: 0,
        compliant: true,
        kicadFilePath: BOARD,
      }),
    );
    vi.mocked(existsSync).mockReturnValue(true);
    vi.mocked(readFileSync).mockReturnValue('fake' as never);
    vi.mocked(parseKicadPcb).mockReturnValue({
      components: [{ reference: 'R1', value: '1k', name: 'R_0805', library: 'Device' }],
    } as never);
    vi.mocked(getDesign).mockResolvedValue({
      netlist: { components: [] },
    } as never);
    vi.mocked(diffBoardVsDesign).mockReturnValue({
      missing: [],
      extra: [],
      mismatches: [],
    });

    const res = await get();

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.design1.status).toBe('synced');
    expect(body.board.status).toBe('loaded');
    expect(body.drc.status).toBe('ok');
  });
});
