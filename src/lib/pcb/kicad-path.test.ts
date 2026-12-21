import { afterEach, describe, expect, it, vi } from 'vitest';
import path from 'node:path';
import { normalizeBoardPath, validateKicadFilePath } from './kicad-path';

describe('validateKicadFilePath', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('accepte un chemin de projet stable sous une racine autorisée', () => {
    expect(
      validateKicadFilePath('C:\\Users\\pc\\Documents\\PartIVA\\projets\\carte.kicad_pcb', {
        allowedRoots: ['C:\\Users\\pc\\Documents\\PartIVA\\projets'],
      }),
    ).toEqual({
      ok: true,
    });
  });

  it.each([
    'C:\\Users\\pc\\AppData\\Local\\Temp\\opencode\\e2e\\carte-test.kicad_pcb',
    '%TEMP%\\carte.kicad_pcb',
    '/tmp/carte.kicad_pcb',
    'C:\\Temp\\carte.kicad_pcb',
  ])('refuse le chemin temporaire %s', (value) => {
    expect(validateKicadFilePath(value)).toEqual({
      ok: false,
      error: 'Le chemin du projet ne peut pas être dans un dossier temporaire.',
    });
  });

  it('refuse une extension invalide', () => {
    expect(validateKicadFilePath('C:\\projets\\carte.kicad_sch').ok).toBe(false);
  });

  it('refuse un chemin vide', () => {
    expect(validateKicadFilePath('   ').ok).toBe(false);
  });

  it('refuse un chemin hors racine autorisée', () => {
    const res = validateKicadFilePath('C:\\Users\\pc\\Desktop\\board.kicad_pcb', {
      allowedRoots: ['C:\\Users\\pc\\Documents\\PartIVA\\projets'],
    });
    expect(res).toEqual({
      ok: false,
      error:
        'Le chemin doit être sous un répertoire autorisé (workRoot/pcb-work, data/pcb-boards, ou PARTIVA_KICAD_ALLOWED_ROOTS).',
    });
  });

  it('refuse un chemin avec traversal ..', () => {
    const res = validateKicadFilePath(
      'C:\\Users\\pc\\Documents\\PartIVA\\projets\\..\\..\\Desktop\\evil.kicad_pcb',
      { allowedRoots: ['C:\\Users\\pc\\Documents\\PartIVA\\projets'] },
    );
    expect(res.ok).toBe(false);
    expect(res.error).toContain('répertoire autorisé');
  });

  it('PARTIVA_KICAD_ALLOWED_ROOTS étend les racines par défaut', () => {
    vi.stubEnv('PARTIVA_KICAD_ALLOWED_ROOTS', 'C:\\Users\\pc\\Desktop');
    const res = validateKicadFilePath('C:\\Users\\pc\\Desktop\\board.kicad_pcb');
    expect(res).toEqual({ ok: true });
  });

  it('opts.allowedRoots remplace les racines par défaut', () => {
    // Même si env pointe ailleurs, opts.allowedRoots prime.
    vi.stubEnv('PARTIVA_KICAD_ALLOWED_ROOTS', 'C:\\SomewhereElse');
    const res = validateKicadFilePath('C:\\Allowed\\board.kicad_pcb', {
      allowedRoots: ['C:\\Allowed'],
    });
    expect(res).toEqual({ ok: true });
  });

  it('accepte un chemin sous workRoot/pcb-work par défaut', () => {
    // Simule un workRoot déterministe.
    vi.stubEnv('PARTIVA_DATA_DIR', 'C:\\PartIVAData');
    const board = path.join('C:\\PartIVAData', 'pcb-work', 'proj-1', 'carte-test.kicad_pcb');
    const res = validateKicadFilePath(board);
    expect(res).toEqual({ ok: true });
  });
});

describe('normalizeBoardPath', () => {
  it('garde un chemin POSIX absolu tel quel', () => {
    expect(normalizeBoardPath('/tmp/carte.kicad_pcb')).toBe('/tmp/carte.kicad_pcb');
  });

  it('retire les espaces superflus en debut et fin', () => {
    expect(normalizeBoardPath('  /tmp/carte.kicad_pcb  ')).toBe('/tmp/carte.kicad_pcb');
  });

  it('normalise un chemin Windows selon la plateforme', () => {
    const normalized = normalizeBoardPath(
      'C:\\Users\\pc\\Documents\\PartIVA\\projets\\carte.kicad_pcb',
    );
    const expected =
      process.platform === 'win32'
        ? 'C:/Users/pc/Documents/PartIVA/projets/carte.kicad_pcb'
        : '/c/Users/pc/Documents/PartIVA/projets/carte.kicad_pcb';
    expect(normalized).toBe(expected);
  });
});
