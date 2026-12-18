// Promote un utilisateur en ADMIN. Usage: npx tsx prisma/set-admin.ts [email]
import { PrismaClient } from '../src/generated/prisma/client';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';

const url = (process.env.DATABASE_URL_LOCAL || 'file:F:/PartIVA/prisma/dev.db').replace(/^file:/, '');
const db = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url }) });

const email = process.argv[2] || 'admin@test.com';
const user = await db.user.update({ where: { email }, data: { role: 'ADMIN' } });
console.log(`✅ ${user.email} promu ADMIN`);
