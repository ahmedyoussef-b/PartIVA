import { beforeEach, describe, expect, it, vi } from 'vitest';

const readFile = vi.fn();
const parseKicadPcb = vi.fn();

vi.mock('node:fs', () => ({
  promises: {
    readFile: (...args: unknown[]) => readFile(...args),
  },
}));

vi.mock('./kicad-file-reader', () => ({
  parseKicadPcb: (...args: unknown[]) => parseKicadPcb(...args),
}));

import { resolveNetsForAnalysis } from './nets-source';

describe('resolveNetsForAnalysis (D-NETS-FROM-BOARD complément)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('DB non vide => retourne DB normalisé (pas de parse fichier)', async () => {
    const result = await resolveNetsForAnalysis({
      nets: [{ name: 'GND', pins: [{ componentId: 'U1', pinName: '3' }] }],
      kicadFilePath: 'data/pcb-work/p1/carte-test.kicad_pcb',
    });

    expect(result).toEqual([
      { name: 'GND', pins: [{ componentId: 'U1', pinName: '3' }], vias: [] },
    ]);
    expect(readFile).not.toHaveBeenCalled();
    expect(parseKicadPcb).not.toHaveBeenCalled();
  });

  it('DB vide + board présent + parse OK => retourne parsed.nets normalisés', async () => {
    readFile.mockResolvedValue('(kicad_pcb (version 20240108))');
    parseKicadPcb.mockReturnValue({
      nets: [
        { name: 'GND', pins: ['U1.3', 'R1.2'] },
        { name: 'VCC', pins: ['U1.1'] },
      ],
    });

    const result = await resolveNetsForAnalysis({
      nets: [],
      kicadFilePath: 'C:/tmp/carte-test.kicad_pcb',
    });

    expect(readFile).toHaveBeenCalledWith('C:/tmp/carte-test.kicad_pcb', 'utf8');
    expect(parseKicadPcb).toHaveBeenCalledWith('(kicad_pcb (version 20240108))');
    expect(result).toEqual([
      {
        name: 'GND',
        pins: [
          { componentId: 'U1', pinName: '3' },
          { componentId: 'R1', pinName: '2' },
        ],
        vias: [],
      },
      { name: 'VCC', pins: [{ componentId: 'U1', pinName: '1' }], vias: [] },
    ]);
  });

  it('DB vide + kicadFilePath absent => []', async () => {
    const result = await resolveNetsForAnalysis({ nets: [], kicadFilePath: null });

    expect(result).toEqual([]);
    expect(readFile).not.toHaveBeenCalled();
    expect(parseKicadPcb).not.toHaveBeenCalled();
  });

  it('DB vide + parse KO => [] (fallback silencieux)', async () => {
    readFile.mockRejectedValue(new Error('ENOENT'));

    const result = await resolveNetsForAnalysis({
      nets: [],
      kicadFilePath: 'C:/tmp/missing.kicad_pcb',
    });

    expect(result).toEqual([]);
  });
});
