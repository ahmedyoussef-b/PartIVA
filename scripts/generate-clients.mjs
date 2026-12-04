// Génère les DEUX clients Prisma à partir d'une seule source de vérité.
//
//  prisma/schema.prisma      (provider sqlite)     → src/generated/prisma
//  prisma/schema.web.prisma  (provider postgresql) → src/generated/prisma-web
//
// Le schéma web est dérivé automatiquement du schéma local : une seule
// définition des modèles à maintenir, aucun risque de divergence.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = process.cwd();
const prismaDir = path.join(root, 'prisma');
const localSchema = path.join(prismaDir, 'schema.prisma');
const webSchema = path.join(prismaDir, 'schema.web.prisma');

const localContent = fs.readFileSync(localSchema, 'utf8');

// Dérive le schéma web : même modèles, provider PostgreSQL, output dédié.
const webContent = localContent
  .replace(/provider\s*=\s*"sqlite"/, 'provider = "postgresql"')
  .replace(
    /output\s*=\s*"\.\.\/src\/generated\/prisma"/,
    'output = "../src/generated/prisma-web"',
  );

fs.writeFileSync(webSchema, webContent, 'utf8');

// Binaire Prisma local (évite les problèmes de npx.cmd sur Windows).
const prismaCli = path.join(root, 'node_modules', 'prisma', 'build', 'index.js');

function generate(schema) {
  console.log(`[db] Prisma generate → ${path.relative(root, schema)}`);
  execFileSync(process.execPath, [prismaCli, 'generate', '--schema', schema], {
    cwd: root,
    stdio: 'inherit',
  });
}

generate(localSchema);
generate(webSchema);

console.log('[db] Clients LOCAL (sqlite) et WEB (postgresql) générés avec succès.');
