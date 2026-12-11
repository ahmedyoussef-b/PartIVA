// Migration de la base de test locale (docker-compose.test.yml, port 5433).
// Force DATABASE_URL avant d'invoquer Prisma : dotenv/config (prisma7.config.ts)
// ne remplace jamais une variable déjà définie dans l'environnement.
import { execSync } from 'node:child_process';

const localUrl = 'postgresql://partiva_test:partiva_test@localhost:5433/partiva_test';
process.env.DATABASE_URL = localUrl;
process.env.DATABASE_URL_UNPOOLED = localUrl;
process.env.DIRECT_URL = localUrl;

console.log(`[migrate:test] cible locale : ${new URL(localUrl).hostname}:${new URL(localUrl).port}`);

execSync('npx prisma migrate deploy --schema prisma/schema.web.prisma', {
  stdio: 'inherit',
  env: process.env,
});
