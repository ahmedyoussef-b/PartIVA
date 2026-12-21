// Garde-fou : refuse un chemin de projet KiCad situé dans un dossier temporaire,
// puis ancre le chemin résolu sous une racine autorisée.
// Pur et testable (env/fs isolables en test).

import { existsSync } from 'node:fs';
import path from 'node:path';

const TEMP_PATTERNS: RegExp[] = [
  /%TEMP%/i,
  /%TMP%/i,
  /appdata[\\/]local[\\/]temp/i,
  /(^|[\\/])tmp[\\/]/i,
  /(^|[\\/])temp[\\/]/i,
];

export interface KicadPathValidation {
  ok: boolean;
  error?: string;
}

export interface KicadPathValidationOptions {
  /** Racines autorisées (remplace les racines par défaut si fourni). */
  allowedRoots?: string[];
}

function workRoot(): string {
  const override = process.env.PARTIVA_DATA_DIR?.trim();
  if (override) return override;
  const appdata = process.env.APPDATA;
  if (appdata) return path.join(appdata, 'PartIVA');
  return path.join(process.cwd(), 'data');
}

function defaultAllowedRoots(): string[] {
  const roots = [path.join(workRoot(), 'pcb-work')];
  const pcbBoards = path.join(process.cwd(), 'data', 'pcb-boards');
  if (existsSync(pcbBoards)) roots.push(pcbBoards);
  // Compat Tauri/desktop : permet d'ajouter des répertoires utilisateur explicites.
  const envRoots = process.env.PARTIVA_KICAD_ALLOWED_ROOTS;
  if (envRoots) {
    for (const r of envRoots
      .split(path.delimiter)
      .map((s) => s.trim())
      .filter(Boolean)) {
      roots.push(r);
    }
  }
  return roots;
}

function isUnderRoot(resolvedPath: string, root: string): boolean {
  const resolvedRoot = path.resolve(root);
  const resolvedFile = path.resolve(resolvedPath);
  return resolvedFile === resolvedRoot || resolvedFile.startsWith(resolvedRoot + path.sep);
}

const OUTSIDE_ALLOWED_ROOT_ERROR =
  'Le chemin doit être sous un répertoire autorisé (workRoot/pcb-work, data/pcb-boards, ou PARTIVA_KICAD_ALLOWED_ROOTS).';

export function validateKicadFilePath(
  raw: string,
  opts?: KicadPathValidationOptions,
): KicadPathValidation {
  const value = raw.trim();
  if (!value) {
    return { ok: false, error: 'kicadFilePath requis' };
  }
  if (!value.toLowerCase().endsWith('.kicad_pcb')) {
    return { ok: false, error: 'kicadFilePath doit pointer vers un fichier .kicad_pcb' };
  }
  if (TEMP_PATTERNS.some((pattern) => pattern.test(value))) {
    return {
      ok: false,
      error: 'Le chemin du projet ne peut pas être dans un dossier temporaire.',
    };
  }

  // Refus traversal explicite (segment ..) avant acceptation.
  const normalized = path.normalize(value);
  const segments = normalized.split(/[\\/]+/);
  if (segments.includes('..')) {
    return { ok: false, error: OUTSIDE_ALLOWED_ROOT_ERROR };
  }

  const resolved = path.resolve(value);
  const roots = opts?.allowedRoots ?? defaultAllowedRoots();
  const allowed = roots.some((root) => isUnderRoot(resolved, root));
  if (!allowed) {
    return { ok: false, error: OUTSIDE_ALLOWED_ROOT_ERROR };
  }

  return { ok: true };
}

/**
 * Normalise un chemin de plateau KiCad (Windows <-> POSIX) :
 * - trim + backslash -> slash
 * - "C:/reste" -> "/c/reste" sur POSIX (forme absolue), conservé tel quel sur win32
 * Pur et testable (aucune dépendance Next / fs).
 */
export function normalizeBoardPath(raw: string): string {
  const value = raw.trim().replace(/\\/g, '/');
  const driveMatch = value.match(/^([A-Za-z]):\/(.*)$/);
  if (driveMatch) {
    const driveLetter = driveMatch[1] ?? '';
    const restRaw = driveMatch[2] ?? '';
    const rest = restRaw ? `/${restRaw}` : '';
    const candidate = `${driveLetter}:${rest}`;
    // Sur Windows, un chemin avec lettre de drive reste exploitable tel quel.
    // Sur POSIX, il est converti en racine absolue (ex. /c/...).
    return process.platform === 'win32' ? candidate : `/${driveLetter.toLowerCase()}${rest}`;
  }
  return value;
}
