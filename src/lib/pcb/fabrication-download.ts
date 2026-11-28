// Registre temporaire des archives fabrication : l'export renvoie un token,
// le téléchargement streame le fichier au lieu d'un base64 géant dans du JSON.

import { randomUUID } from 'node:crypto';
import { existsSync, unlinkSync } from 'node:fs';

interface ArchiveEntry {
  filePath: string;
  fileName: string;
  expiresAt: number;
}

const TTL_MS = 15 * 60 * 1000;
const entries = new Map<string, ArchiveEntry>();

export function registerFabricationArchive(filePath: string, fileName: string): string {
  const token = randomUUID();
  entries.set(token, { filePath, fileName, expiresAt: Date.now() + TTL_MS });
  return token;
}

export function getFabricationArchive(token: string): ArchiveEntry | null {
  const entry = entries.get(token);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt || !existsSync(entry.filePath)) {
    try {
      if (existsSync(entry.filePath)) unlinkSync(entry.filePath);
    } catch {
      // nettoyage best-effort
    }
    entries.delete(token);
    return null;
  }
  return entry;
}

export function consumeFabricationArchive(token: string): ArchiveEntry | null {
  const entry = getFabricationArchive(token);
  if (!entry) return null;
  entries.delete(token);
  return entry;
}
