/**
 * Source de vérité UNIQUE pour le mode de base de données.
 *
 * Une application hybride ne peut pas utiliser un seul client Prisma pour
 * deux providers : le provider est gravé dans le client généré. On génère
 * donc deux clients (local SQLite / web PostgreSQL) et ce module décide
 * lequel est actif, une fois pour toutes, sans contournement.
 *
 * Règles de détermination (ordre de priorité) :
 *   1. PARTIVA_DB_MODE=web|local  → forcage explicite (CI, tests)
 *   2. DATABASE_URL en `postgres://` ou `postgresql://` → web
 *   3. sinon (file:, sqlite:, vide) → local
 */
export type DbMode = 'web' | 'local';

const rawUrl =
  process.env.DATABASE_URL ||
  process.env.DATABASE_URL_UNPOOLED ||
  process.env.DIRECT_URL ||
  '';

export const dbMode: DbMode =
  process.env.PARTIVA_DB_MODE === 'web' ||
  process.env.PARTIVA_DB_MODE === 'local'
    ? (process.env.PARTIVA_DB_MODE as DbMode)
    : /^postgres(ql)?:\/\//i.test(rawUrl)
      ? 'web'
      : 'local';

export const isWebDb = dbMode === 'web';
export const isLocalDb = dbMode === 'local';

/** Provider attendu par Better Auth / Prisma pour le mode courant. */
export const dbProvider = isWebDb ? 'postgresql' : 'sqlite';

export function isFileUrl(url: string): boolean {
  return url.startsWith('file:') || url.startsWith('sqlite:');
}
