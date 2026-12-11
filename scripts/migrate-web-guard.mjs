// Garde de `npm run db:migrate:web` : empêche de migrer par accident une base
// distante (ex. Neon) depuis un poste local.
//
// Règles :
//   - URL absente, `file:`/`sqlite:` ou hôte localhost/127.0.0.1/::1 → autorisé (exit 0).
//   - URL distante sans PARTIVA_ALLOW_REMOTE_MIGRATE=true → bloqué (exit 1).
//   - URL distante avec PARTIVA_ALLOW_REMOTE_MIGRATE=true → autorisé (exit 0).
import 'dotenv/config';

const url = process.env.DATABASE_URL || process.env.DATABASE_URL_UNPOOLED || process.env.DIRECT_URL || '';
const allowRemote = process.env.PARTIVA_ALLOW_REMOTE_MIGRATE === 'true';

function isLocal(value) {
  if (!value) return true; // rien à protéger : Prisma échouera explicitement
  if (value.startsWith('file:') || value.startsWith('sqlite:')) return true;
  try {
    const host = new URL(value).hostname;
    return host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]';
  } catch {
    return false;
  }
}

if (!isLocal(url) && !allowRemote) {
  let host = '(illisible)';
  try {
    host = new URL(url).hostname;
  } catch {
    // garde le libellé par défaut
  }
  console.error('⚠️  Migration vers une base DISTANTE détectée.');
  console.error(`   DATABASE_URL pointe vers : ${host}`);
  console.error('   Relancer avec PARTIVA_ALLOW_REMOTE_MIGRATE=true si c’est intentionnel.');
  process.exit(1);
}

process.exit(0);
