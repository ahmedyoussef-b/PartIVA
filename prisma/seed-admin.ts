/**
 * Injecte l'administrateur défini dans .env.local vers la BDD LOCALE.
 *
 * .env.local n'est JAMAIS modifié — on le lit uniquement pour récupérer
 * ADMIN_EMAIL / ADMIN_PASSWORD / ADMIN_NAME (config partagée web ↔ local).
 *
 * Le mot de passe est haché avec le MÊME algorithme que Better Auth
 * (hashPassword de better-auth/crypto) pour que le sign-in fonctionne.
 *
 * Usage : npx tsx prisma/seed-admin.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '../src/generated/prisma/client';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { hashPassword } from 'better-auth/crypto';

const root = process.cwd();

// Lecture de .env.local (enlecture seule, jamais écrit).
const envPath = path.join(root, '.env.local');
const values: Record<string, string> = {};
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq < 0) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed
      .slice(eq + 1)
      .trim()
      .replace(/^["']|["']$/g, '');
    values[key] = value;
  }
}

const email = values.ADMIN_EMAIL;
const password = values.ADMIN_PASSWORD;
const name = values.ADMIN_NAME || 'Admin PartIVA';

if (!email || !password) {
  console.error('❌ ADMIN_EMAIL / ADMIN_PASSWORD absents de .env.local');
  process.exit(1);
}

const dbPath = (process.env.DATABASE_URL_LOCAL || 'file:F:/PartIVA/prisma/dev.db').replace(
  /^file:/,
  '',
);
const db = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: dbPath }) });

// Better Auth : le compte credential stocke le mot de passe haché.
const hashed = await hashPassword(password);

const user = await db.user.upsert({
  where: { email },
  update: { name, role: 'ADMIN', emailVerified: true },
  create: { email, name, role: 'ADMIN', emailVerified: true },
});

await db.account.upsert({
  where: {
    providerId_accountId: { providerId: 'credential', accountId: user.id },
  },
  update: { password: hashed },
  create: {
    userId: user.id,
    providerId: 'credential',
    accountId: user.id,
    password: hashed,
  },
});

console.log(`✅ Admin local synchronisé depuis .env.local : ${email} (${name})`);
console.log('   Identifiants identiques en mode web et en mode local.');
