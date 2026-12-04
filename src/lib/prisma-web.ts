/**
 * Client Prisma WEB — toujours PostgreSQL (Neon).
 * Utilisé par le mode web (Vercel) et le mode hybride (synchro cloud).
 */
import { PrismaClient } from '@/generated/prisma-web/client';
import { PrismaPg } from '@prisma/adapter-pg';

const connectionString =
  process.env.DATABASE_URL_WEB ||
  process.env.DATABASE_URL ||
  process.env.DATABASE_URL_UNPOOLED ||
  '';

function create() {
  const adapter = new PrismaPg({
    connectionString,
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 30_000,
    max: 10,
  });
  return new PrismaClient({ adapter });
}

let instance: PrismaClient | undefined;

/** Client web (singleton). */
export function getWebPrisma(): PrismaClient {
  if (!instance) instance = create();
  return instance;
}
