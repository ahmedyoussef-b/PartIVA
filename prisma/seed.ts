import 'dotenv/config';
import { PrismaClient } from '@/generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { hashPassword } from 'better-auth/crypto';
import seedRules from './seed.rules';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL is not set in environment variables');
}

const adapter = new PrismaPg(
  {
    connectionString,
    connectionTimeoutMillis: 30000,
  },
  {
    schema: 'public',
  },
);

const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('🌱 Starting seed...');

  // ── Seed des règles d'art (nouveau) ────────────────────────────────
  console.log('🌿 Seeding 28 rules d\'art...');
  try {
    await seedRules(prisma);
    console.log('✅ 28 règles insérées avec succès');
  } catch (error) {
    console.error(
      '⚠️  Erreur seed rules, continuation:',
      error instanceof Error ? error.message : String(error),
    );
  }

  // ── Users ───────────────────────────────────────────────────────────
  // E24-R2 — CI fournit E2E_ADMIN_EMAIL/PASSWORD ; fallback sur ADMIN_* pour la prod réelle.
  const adminEmail = process.env.E2E_ADMIN_EMAIL ?? process.env.ADMIN_EMAIL;
  const adminPassword = process.env.E2E_ADMIN_PASSWORD ?? process.env.ADMIN_PASSWORD;
  const adminName = process.env.ADMIN_NAME ?? 'Admin PartIVA';

  let admin: Awaited<ReturnType<typeof prisma.user.upsert>>;
  let user: Awaited<ReturnType<typeof prisma.user.upsert>>;
  let viewer: Awaited<ReturnType<typeof prisma.user.upsert>>;
  let client2: Awaited<ReturnType<typeof prisma.user.upsert>>;

  if (adminEmail && adminPassword) {
    // ── Production : admin réel (E7-S01) ──────────────────────────
    console.log('👤 Creating real admin (ADMIN_EMAIL/ADMIN_PASSWORD defined)...');
    admin = await prisma.user.upsert({
      where: { email: adminEmail },
      update: { name: adminName, role: 'ADMIN' },
      create: {
        email: adminEmail,
        name: adminName,
        role: 'ADMIN',
      },
    });

    const adminPasswordHash = await hashPassword(adminPassword);
    await prisma.account.upsert({
      where: { providerId_accountId: { providerId: 'credential', accountId: admin.id } },
      update: { password: adminPasswordHash },
      create: {
        userId: admin.id,
        accountId: admin.id,
        providerId: 'credential',
        password: adminPasswordHash,
      },
    });
    console.log(`✅ Admin réel créé : ${adminEmail}`);

    // En production : création des 3 utilisateurs E2E dédiés (E12-R1e)
    console.log('👥 Creating E2E users (user/viewer/client2)...');

    // E2E emails — même résolution que e2e/fixtures/users.ts (évite les 401).
    // Déclarés AVANT leur première utilisation (E27) : `const` est sujet à la
    // temporal dead zone, une déclaration plus bas provoquerait un
    // ReferenceError à l'exécution (« used before its declaration »).
    const e2eUserEmail = process.env.E2E_USER_EMAIL ?? 'user@partiva.dev';
    const e2eViewerEmail = process.env.E2E_VIEWER_EMAIL ?? 'viewer@partiva.dev';
    const e2eClient2Email = process.env.E2E_CLIENT2_EMAIL ?? 'client2@partiva.dev';

    const e2eUser = await prisma.user.upsert({
      where: { email: e2eUserEmail },
      update: { name: 'E2E User', role: 'USER' },
      create: {
        email: e2eUserEmail,
        name: 'E2E User',
        role: 'USER',
      },
    });
    const e2eViewer = await prisma.user.upsert({
      where: { email: e2eViewerEmail },
      update: { name: 'E2E Viewer', role: 'VIEWER' },
      create: {
        email: e2eViewerEmail,
        name: 'E2E Viewer',
        role: 'VIEWER',
      },
    });
    const e2eClient2 = await prisma.user.upsert({
      where: { email: e2eClient2Email },
      update: { name: 'E2E Client 2', role: 'USER' },
      create: {
        email: e2eClient2Email,
        name: 'E2E Client 2',
        role: 'USER',
      },
    });
    // E24-R2 — mot de passe commun : les comptes E2E partagent ADMIN_PASSWORD.
    // `e2e/fixtures/users.ts` retombe sur ADMIN_PASSWORD pour les 3 rôles : si
    // les comptes E2E avaient un autre mot de passe, les setups USER/VIEWER
    // échoueraient en 401 et tous les tests attendant un 403 « rôle non-admin »
    // seraient faux (le storage state pointerait sur le compte admin).
    const e2ePasswordHash = await hashPassword(adminPassword);
    await prisma.account.upsert({
      where: { providerId_accountId: { providerId: 'credential', accountId: e2eUser.id } },
      update: { password: e2ePasswordHash },
      create: {
        userId: e2eUser.id,
        accountId: e2eUser.id,
        providerId: 'credential',
        password: e2ePasswordHash,
      },
    });
    const e2eUserPassword = process.env.E2E_USER_PASSWORD ?? adminPassword;
    const e2eViewerPassword = process.env.E2E_VIEWER_PASSWORD ?? adminPassword;
    const e2eClient2Password = process.env.E2E_CLIENT2_PASSWORD ?? adminPassword;
    const e2ePasswordHashUser = await hashPassword(e2eUserPassword);
    const e2ePasswordHashViewer = await hashPassword(e2eViewerPassword);
    const e2ePasswordHashClient2 = await hashPassword(e2eClient2Password);
    await prisma.account.upsert({
      where: { providerId_accountId: { providerId: 'credential', accountId: e2eUser.id } },
      update: { password: e2ePasswordHashUser },
      create: {
        userId: e2eUser.id,
        accountId: e2eUser.id,
        providerId: 'credential',
        password: e2ePasswordHashUser,
      },
    });
    await prisma.account.upsert({
      where: { providerId_accountId: { providerId: 'credential', accountId: e2eViewer.id } },
      update: { password: e2ePasswordHashViewer },
      create: {
        userId: e2eViewer.id,
        accountId: e2eViewer.id,
        providerId: 'credential',
        password: e2ePasswordHashViewer,
      },
    });
    await prisma.account.upsert({
      where: { providerId_accountId: { providerId: 'credential', accountId: e2eClient2.id } },
      update: { password: e2ePasswordHashClient2 },
      create: {
        userId: e2eClient2.id,
        accountId: e2eClient2.id,
        providerId: 'credential',
        password: e2ePasswordHashClient2,
      },
    });
    console.log(
      `✅ E2E users créés : ${e2eUserEmail} (password: ${e2eUserPassword}), ${e2eViewerEmail} (password: ${e2eViewerPassword}), ${e2eClient2Email} (password: ${e2eClient2Password})`,
    );

    user = e2eUser;
    viewer = e2eViewer;
    client2 = e2eClient2;
  } else {
    // ── Dev : utilisateurs mock (E7-S01) ──────────────────────────
    console.log('⚠️  ADMIN_EMAIL/ADMIN_PASSWORD absents → utilisateurs mock (dev uniquement)');
    console.log('👤 Creating users...');
    admin = await prisma.user.upsert({
      where: { email: 'admin@partiva.dev' },
      update: { name: 'Marc Dubois', role: 'ADMIN' },
      create: {
        email: 'admin@partiva.dev',
        name: 'Marc Dubois',
        role: 'ADMIN',
      },
    });

    user = await prisma.user.upsert({
      where: { email: 'user@partiva.dev' },
      update: { name: 'Sophie Martin', role: 'USER' },
      create: {
        email: 'user@partiva.dev',
        name: 'Sophie Martin',
        role: 'USER',
      },
    });

    viewer = await prisma.user.upsert({
      where: { email: 'viewer@partiva.dev' },
      update: { name: 'Thomas Bernard', role: 'VIEWER' },
      create: {
        email: 'viewer@partiva.dev',
        name: 'Thomas Bernard',
        role: 'VIEWER',
      },
    });

    client2 = await prisma.user.upsert({
      where: { email: 'client2@partiva.dev' },
      update: { name: 'Marie Lefèvre', role: 'USER' },
      create: {
        email: 'client2@partiva.dev',
        name: 'Marie Lefèvre',
        role: 'USER',
      },
    });

    const devPasswordHash = await hashPassword('PartIVA-dev-2026!');

    await prisma.account.upsert({
      where: { providerId_accountId: { providerId: 'credential', accountId: admin.id } },
      update: { password: devPasswordHash },
      create: {
        userId: admin.id,
        accountId: admin.id,
        providerId: 'credential',
        password: devPasswordHash,
      },
    });

    await prisma.account.upsert({
      where: { providerId_accountId: { providerId: 'credential', accountId: user.id } },
      update: { password: devPasswordHash },
      create: {
        userId: user.id,
        accountId: user.id,
        providerId: 'credential',
        password: devPasswordHash,
      },
    });

    await prisma.account.upsert({
      where: { providerId_accountId: { providerId: 'credential', accountId: viewer.id } },
      update: { password: devPasswordHash },
      create: {
        userId: viewer.id,
        accountId: viewer.id,
        providerId: 'credential',
        password: devPasswordHash,
      },
    });

    await prisma.account.upsert({
      where: { providerId_accountId: { providerId: 'credential', accountId: client2.id } },
      update: { password: devPasswordHash },
      create: {
        userId: client2.id,
        accountId: client2.id,
        providerId: 'credential',
        password: devPasswordHash,
      },
    });
  }

  // ── Summary ────────────────────────────────────────────────────────
  console.log('\n✅ Seed completed successfully!');
  const counts = {
    users: await prisma.user.count(),
    auditLogs: await prisma.auditLog.count(),
    requests: await prisma.request.count(),
    rules: await prisma.rule.count(),
  };
  for (const [table, count] of Object.entries(counts)) {
    console.log(`  ${table}: ${count}`);
  }
  await prisma.$disconnect();
}

main()
  .then(() => console.log('\n✨ Done.'))
  .catch((error) => {
    console.error('❌ Seed failed:', error);
    process.exit(1);
  });