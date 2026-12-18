// Peuple les 27 règles d'art dans la BDD du mode courant.
// Local  : npx tsx prisma/seed-run.ts
// Web    : PARTIVA_DB_MODE=web npx tsx prisma/seed-run.ts
import { PrismaClient as LocalClient } from '../src/generated/prisma/client';
import { PrismaClient as WebClient } from '../src/generated/prisma-web/client';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { PrismaPg } from '@prisma/adapter-pg';
import seedPrisma from './seed.rules';

const isWeb = process.env.PARTIVA_DB_MODE === 'web';

const db = isWeb
  ? new WebClient({
      adapter: new PrismaPg({
        connectionString: process.env.DATABASE_URL_WEB || process.env.DATABASE_URL || '',
      }),
    })
  : new LocalClient({
      adapter: new PrismaBetterSqlite3({
        url: (process.env.DATABASE_URL_LOCAL || 'file:F:/PartIVA/prisma/dev.db').replace(/^file:/, ''),
      }),
    });

await seedPrisma(db);
console.log(`✅ Règles d'art injectées dans la BDD ${isWeb ? 'WEB' : 'LOCALE'}`);
