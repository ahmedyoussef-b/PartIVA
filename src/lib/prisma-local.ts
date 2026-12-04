/**
 * Client Prisma LOCAL — toujours SQLite.
 * Utilisé par le mode Tauri (hors ligne) et le mode hybride.
 */
import { PrismaClient } from '@/generated/prisma/client';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';

const filePath = (
  process.env.DATABASE_URL_LOCAL ||
  process.env.DATABASE_URL ||
  'file:F:/PartIVA/prisma/dev.db'
).replace(/^(file|sqlite):/, '');

function create() {
  const adapter = new PrismaBetterSqlite3({ url: filePath });
  return new PrismaClient({ adapter });
}

let instance: PrismaClient | undefined;

/** Client local (singleton). */
export function getLocalPrisma(): PrismaClient {
  if (!instance) instance = create();
  return instance;
}
