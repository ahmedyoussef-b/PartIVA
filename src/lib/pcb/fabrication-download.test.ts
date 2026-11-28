import { describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  consumeFabricationArchive,
  getFabricationArchive,
  registerFabricationArchive,
} from './fabrication-download';

describe('fabrication-download', () => {
  it('enregistre puis consomme une archive une seule fois', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'partiva-fab-test-'));
    const file = path.join(dir, 'carte.zip');
    writeFileSync(file, 'zip');
    const token = registerFabricationArchive(file, 'carte.zip');
    expect(getFabricationArchive(token)).toMatchObject({ fileName: 'carte.zip' });
    expect(consumeFabricationArchive(token)).toMatchObject({ fileName: 'carte.zip' });
    expect(getFabricationArchive(token)).toBeNull();
    rmSync(dir, { recursive: true, force: true });
  });

  it('renvoie null pour un token inconnu', () => {
    expect(getFabricationArchive('inconnu')).toBeNull();
  });
});
