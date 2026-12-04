import 'dotenv/config';
import type { PrismaClient } from '@/generated/prisma/client';
import { dbMode, isWebDb } from '@/lib/db/mode';
import { getLocalPrisma } from '@/lib/prisma-local';
import { getWebPrisma } from '@/lib/prisma-web';

/**
 * Point d'entrée UNIQUE pour toutes les routes et tous les services.
 *
 * Les deux modèles générés exposent exactement les mêmes noms de modèles
 * (User, Request, PcbProject, Rule, …) : le cast est donc sûr et stable.
 * Aucun adaptateur n'est instancié inutilement — seul le client du mode
 * courant est créé, ce qui évite tout conflit de provider.
 */
export const prisma: PrismaClient = (isWebDb ? getWebPrisma() : getLocalPrisma()) as PrismaClient;

export { dbMode, isWebDb, isLocalDb } from '@/lib/db/mode';
export type { PrismaClient } from '@/generated/prisma/client';
