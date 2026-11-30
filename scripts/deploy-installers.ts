// Déploie les installateurs Tauri produits vers Vercel Blob et les enregistre
// dans `desktop_installers`. Idempotent : une URL déjà connue n'est pas recréée.
//
// Usage : npx tsx scripts/deploy-installers.ts [chemin/du/bundle]
// Par défaut : desktop/src-tauri/target/release/bundle

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { head, put } from '@vercel/blob';
import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

const bundleRoot = process.argv[2]
  ? path.resolve(process.cwd(), process.argv[2])
  : path.resolve(process.cwd(), 'desktop/src-tauri/target/release/bundle');
const version = process.env.INSTALLER_VERSION?.trim() || '0.1.0';

const files: Array<{ full: string; name: string; fileType: 'exe' | 'msi' }> = [];
for (const sub of ['nsis', 'msi']) {
  const dir = path.join(bundleRoot, sub);
  if (!existsSync(dir)) continue;
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (!statSync(full).isFile()) continue;
    const lower = name.toLowerCase();
    if (!lower.endsWith('.exe') && !lower.endsWith('.msi')) continue;
    files.push({ full, name, fileType: lower.endsWith('.msi') ? 'msi' : 'exe' });
  }
}

if (files.length === 0) {
  console.error('Aucun installateur trouvé dans', bundleRoot);
  process.exit(1);
}

// Le pooler Neon coupe parfois la connexion : l'URL directe est plus stable
// pour un script de déploiement ponctuel.
const connectionString =
  process.env.DIRECT_URL || process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
const client = new pg.Client({
  connectionString,
  ssl: { rejectUnauthorized: false },
  connectionTimeoutMillis: 15000,
});
// Neon coupe parfois la connexion : on absorbe l'événement et on retente.
client.on('error', (error) => console.warn('PG error (retry)', error.message));

async function retry<T>(label: string, fn: () => Promise<T>, attempts = 6): Promise<T> {
  let lastError: unknown = null;
  for (let i = 0; i < attempts; i += 1) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      console.warn(`${label} échoué (${i + 1}/${attempts}) :`, (error as Error).message);
      await new Promise((resolve) => setTimeout(resolve, 1500 * (i + 1)));
      if (!connected) {
        await client.connect().catch(() => undefined);
        connected = true;
      }
    }
  }
  throw lastError;
}

let connected = false;
await retry('connexion DB', async () => {
  if (!connected) {
    await client.connect();
    connected = true;
  }
});

try {
  for (const { full, name, fileType } of files) {
    const existing = await retry('lookup ' + name, () =>
      client.query('select id from desktop_installers where "fileUrl" like $1 limit 1', [
        `%/${encodeURIComponent(name)}`,
      ]),
    );
    if (existing.rows.length > 0) {
      console.log('DÉJÀ DÉPLOYÉ', name);
      continue;
    }

    const pathname = `desktop-installers/v${version}/${name}`;
    // Une tentative précédente a pu créer le blob sans insérer la ligne BDD.
    let blobUrl: string | null = null;
    try {
      const existingBlob = await head(pathname, { token: process.env.BLOB_READ_WRITE_TOKEN });
      blobUrl = existingBlob.url;
      console.log('BLOB EXISTANT RÉCUPÉRÉ', name, blobUrl);
    } catch {
      // pas de blob : on l'upload
    }

    if (!blobUrl) {
      const blob = await retry('upload ' + name, () =>
        put(pathname, readFileSync(full), {
          access: 'public',
          contentType:
            fileType === 'msi'
              ? 'application/x-msi'
              : 'application/vnd.microsoft.portable-executable',
          token: process.env.BLOB_READ_WRITE_TOKEN,
          // Les installateurs dépassent 100 MiB : le transfert simple expire.
          multipart: statSync(full).size > 100 * 1024 * 1024,
          allowOverwrite: true,
        }),
      );
      blobUrl = blob.url;
    }
    const isLatest = fileType === 'exe'; // le setup NSIS est proposé en premier
    await retry('insert ' + name, () =>
      client.query(
        'insert into desktop_installers (id, version, os, "fileType", "fileUrl", "fileSize", "isLatest") values ($1,$2,$3,$4,$5,$6,$7)',
        [
          `inst-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          version,
          'windows',
          fileType,
          blobUrl,
          statSync(full).size,
          isLatest,
        ],
      ),
    );
    console.log('DÉPLOYÉ', name, statSync(full).size, blobUrl);
  }
  const count = await retry('count', () =>
    client.query('select count(*)::int as n from desktop_installers'),
  );
  console.log('TOTAL_INSTALLERS', count.rows[0].n);
} finally {
  await client.end();
}
