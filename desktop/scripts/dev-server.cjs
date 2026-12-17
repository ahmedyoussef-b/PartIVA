/* eslint-disable @typescript-eslint/no-require-imports */
// Dev server for PartIVA Desktop (`tauri dev`).
// 1. Load local config from %APPDATA%\PartIVA\db.toml (or PARTIVA_* env vars).
// 2. Inject DATABASE_URL / BETTER_AUTH_SECRET / optional LLM keys.
// 3. Run the Next.js dev server on port 3100 (no standalone build, no sidecar).
//
// This script is used as Tauri's `beforeDevCommand`; Rust navigates the webview
// to http://localhost:3100/ and skips the Node sidecar in dev mode.

const { execSync, spawn } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const net = require('net');
const path = require('path');

const root = path.resolve(__dirname, '..', '..');
// Must match `build.devUrl` in desktop/src-tauri/tauri.conf.json.
const port = '3100';

function readKey(content, wanted) {
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq < 0) continue;
    if (line.slice(0, eq).trim() !== wanted) continue;
    const value = line
      .slice(eq + 1)
      .trim()
      .replace(/^["']|["']$/g, '');
    if (value) return value;
  }
  return null;
}

const appData = process.env.APPDATA || '';
const configFile = appData ? path.join(appData, 'PartIVA', 'db.toml') : null;
let content = null;
if (configFile && fs.existsSync(configFile)) {
  // T4.1 — remove a UTF-8 BOM (PowerShell `>` / `Out-File` often adds one).
  content = fs.readFileSync(configFile, 'utf8').replace(/^\uFEFF/, '');
  console.log(`[dev] config: ${configFile}`);
} else {
  console.log('[dev] config: db.toml absent (variables PARTIVA_* uniquement)');
}

const env = { ...process.env };

const databaseUrl =
  process.env.PARTIVA_DATABASE_URL?.trim() || (content ? readKey(content, 'DATABASE_URL') : null);
if (databaseUrl) env.DATABASE_URL = databaseUrl;

// Stable secret in all cases (avoids Better Auth's per-process default secret).
env.BETTER_AUTH_SECRET =
  process.env.PARTIVA_BETTER_AUTH_SECRET?.trim() ||
  (content ? readKey(content, 'BETTER_AUTH_SECRET') : null) ||
  'partiva-desktop-dev-secret-32-chars-min';
env.BETTER_AUTH_URL = `http://localhost:${port}`;
// Enables desktop-only routes (KiCad launch) from the dev server.
env.PARTIVA_DESKTOP = '1';
// Cache/verrou Next.js dédiés au dev desktop (peut cohabiter avec le dev web).
env.PARTIVA_DESKTOP_DEV = '1';

const llmKeys = [
  'GROQ_API_KEY',
  'GROQ_MODEL',
  'GROQ_BASE_URL',
  'CEREBRAS_API_KEY',
  'CEREBRAS_MODEL',
  'OPENROUTER_API_KEY',
  'OPENROUTER_MODEL',
  'OPENAI_API_KEY',
  'OPENAI_MODEL',
  'GOOGLE_AI_API_KEY',
  'LLM_PROVIDER',
];
const injected = [];
for (const key of llmKeys) {
  const value = process.env[key]?.trim() || (content ? readKey(content, key) : null);
  if (value) {
    env[key] = value;
    injected.push(key);
  }
}

// Never log secret values, only presence.
console.log(`[dev] DATABASE_URL ${databaseUrl ? 'injectée' : 'absente (écran de configuration)'}`);
console.log(`[dev] clés LLM injectées: ${injected.length ? injected.join(', ') : 'aucune'}`);

const nextBin = path.join(root, 'node_modules', 'next', 'dist', 'bin', 'next');
if (!fs.existsSync(nextBin)) {
  console.error(`[dev] next introuvable: ${nextBin} (npm install requis)`);
  process.exit(1);
}

const args = [nextBin, 'dev', '-p', port];
if (process.env.PARTIVA_DEV_WEBPACK === '1') args.push('--webpack');
// Le client Prisma doit refléter le schéma courant, sinon les routes qui
// utilisent un modèle ajouté récemment plantent avec "reading 'findMany'".
// `npx prisma generate` coûte ~1,3 s + le démarrage de npx à chaque lancement :
// on ne le relance que si le schéma, la config ou la version de Prisma changent.
function prismaFingerprint() {
  const hash = crypto.createHash('sha256');
  for (const file of [
    path.join(root, 'prisma', 'schema.prisma'),
    path.join(root, 'prisma7.config.ts'),
    path.join(root, 'node_modules', 'prisma', 'package.json'),
  ]) {
    if (fs.existsSync(file)) hash.update(fs.readFileSync(file));
  }
  return hash.digest('hex');
}

function prismaClientIsCurrent() {
  const stamp = path.join(root, '.next-desktop', 'prisma-client.stamp');
  const client = path.join(root, 'src', 'generated', 'prisma', 'client.ts');
  return (
    fs.existsSync(client) &&
    fs.existsSync(stamp) &&
    fs.readFileSync(stamp, 'utf8').trim() === prismaFingerprint()
  );
}

if (prismaClientIsCurrent()) {
  console.log('[dev] prisma generate ignoré (schéma inchangé)');
} else {
  console.log('[dev] prisma generate (client local)');
  const prismaBin = path.join(root, 'node_modules', '.bin', process.platform === 'win32' ? 'prisma.cmd' : 'prisma');
  execSync(`"${prismaBin}" generate`, { cwd: root, stdio: 'inherit' });
  const stamp = path.join(root, '.next-desktop', 'prisma-client.stamp');
  fs.mkdirSync(path.dirname(stamp), { recursive: true });
  fs.writeFileSync(stamp, prismaFingerprint());
}

console.log(`[dev] next dev -p ${port} (${root})`);

// Un serveur déjà à l'écoute sur 3100 est réutilisé : deux `tauri dev`
// simultanés ne doivent pas faire échouer beforeDevCommand (EADDRINUSE).
function portIsListening(portNumber) {
  return new Promise((resolve) => {
    const socket = net.connect({ host: '127.0.0.1', port: portNumber });
    socket.setTimeout(1000, () => {
      socket.destroy();
      resolve(false);
    });
    socket.on('connect', () => {
      socket.end();
      resolve(true);
    });
    socket.on('error', () => resolve(false));
  });
}

// La webview n'ouvre `/` qu'après la compilation Rust (~56 s à froid).
// Pré-chauffons `/` et `/login` dès que Next répond, pendant que cargo travaille,
// pour éviter d'attendre leur compilation à l'ouverture de la fenêtre.
function httpStatus(pathname, timeoutMs) {
  return new Promise((resolve) => {
    const req = http.get({ host: '127.0.0.1', port: Number(port), path: pathname }, (res) => {
      res.resume();
      res.on('end', () => resolve(res.statusCode ?? 0));
    });
    req.setTimeout(timeoutMs, () => {
      req.destroy();
      resolve(0);
    });
    req.on('error', () => resolve(0));
  });
}

async function warmUpNext() {
  const deadline = Date.now() + 120_000;
  while (Date.now() < deadline) {
    // /api/health : ni BDD ni auth — sonde de disponibilité sans effet de bord.
    if ((await httpStatus('/api/health', 4000)) > 0) break;
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  const paths = ['/', '/login'];
  const statuses = await Promise.all(paths.map((p) => httpStatus(p, 60_000)));
  console.log(
    `[dev] routes pré-chauffées: ${paths.map((p, i) => `${p}=${statuses[i]}`).join(', ')}`,
  );
}

function startNext() {
  const child = spawn(process.execPath, args, {
    cwd: root,
    env,
    stdio: 'inherit',
  });

  warmUpNext().catch((err) => console.error('[dev] pré-chauffage ignoré:', err.message));

  let stopping = false;
  function stop(code) {
    if (stopping) return;
    stopping = true;
    try {
      child.kill();
    } catch {
      // ignore
    }
    process.exit(code);
  }

  process.on('SIGINT', () => stop(0));
  process.on('SIGTERM', () => stop(0));
  process.on('exit', () => {
    try {
      child.kill();
    } catch {
      // ignore
    }
  });
  child.on('exit', (code) => {
    stopping = true;
    process.exit(code ?? 0);
  });
  child.on('error', (err) => {
    console.error('[dev] échec du lancement de next dev:', err.message);
    process.exit(1);
  });
}

portIsListening(Number(port)).then((listening) => {
  if (listening) {
    // Un serveur Next.js tourne déjà sur ce port (instance de `tauri dev`
    // précédente, ou `npm run dev` resté ouvert). Réutiliser ce serveur est
    // correct POUR LE SERVEUR, mais Tauri démarre alors une webview supplémentaire
    // pointant vers le même port : plusieurs webviews partageant le même HMR
    // Turbopack provoquent des rechargements `/` en boucle infinie.
    // On tue l'ancienne instance de dev-server et on reprend le port proprement.
    console.log(`[dev] port ${port} déjà occupé — nettoyage de l'instance précédente.`);
    try {
      // Tuer les processus Node qui écoutent sur le port (next dev, dev-server).
      execSync(
        `for /f "tokens=5" %a in ('netstat -ano ^| findstr :${port} ^| findstr LISTENING') do taskkill /F /PID %a`,
        { stdio: 'ignore' },
      );
    } catch {
      /* best-effort */
    }
    // Petite attente pour libérer le port avant de redémarrer.
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500);
  }
  startNext();
});
