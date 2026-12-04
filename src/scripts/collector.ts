// Collecteur de sources documentaires
// Télécharge les sources web vers raw/<source_id>/<date>/<fichier>
import axios from 'axios';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const RAW_ROOT = path.join('F:', path.sep, 'PartIVA', 'src', 'data', 'raw');
const RATE_LIMIT_MS = 1000; // 1 req/seconde par domaine
const MAX_RETRIES = 3;

interface Source {
  id: string;
  name: string;
  url: string;
  type: 'github' | 'http' | 'api';
  category: 'kicad' | 'application_note' | 'standard' | 'component';
  original_filename?: string;
}

interface FileMeta {
  source_id: string;
  retrieved_at: string;
  url: string;
  license: string;
  file_type: string;
  original_filename: string;
  checksum_sha256: string;
  size_bytes: number;
}

// Stockage des derniers temps de téléchargement par domaine pour le rate limiting
const lastRequestByDomain = new Map<string, number>();

// Rate limiting simple
function waitForRateLimit(domain: string): Promise<void> {
  const last = lastRequestByDomain.get(domain) || 0;
  const elapsed = Date.now() - last;
  const wait = Math.max(0, RATE_LIMIT_MS - elapsed);
  if (wait > 0) {
    return new Promise(resolve => setTimeout(resolve, wait));
  }
  return Promise.resolve();
}

// Calculer le checksum SHA-256 d'un buffer
function calculateChecksum(buffer: Buffer): string {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

// Télécharger un fichier
async function downloadFile(url: string, destPath: string): Promise<boolean> {
  try {
    const response = await axios({
      method: 'GET',
      url,
      responseType: 'arraybuffer',
      timeout: 30000,
    });

    const buffer = Buffer.from(response.data);
    const checksum = calculateChecksum(buffer);
    const size = buffer.length;

    // Écrire le fichier
    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    fs.writeFileSync(destPath, buffer);

    console.log(`✅ Téléchargé: ${path.basename(destPath)} (${size} bytes, ${checksum.substring(0, 8)}...)`);
    return true;
  } catch (error) {
    console.error(`❌ Échec téléchargement ${url}:`, (error as Error).message);
    return false;
  }
}

// Définir les sources prioritaires
const SOURCES: Source[] = [
  // JLCPCB KiCad Library
  {
    id: 'jlcpcb-kicad-library',
    name: 'JLCPCB KiCad Library',
    url: 'https://github.com/jlcpcb/kicad-library',
    type: 'github',
    category: 'kicad',
  },
  // TI Application Notes (on téléchargera les PDFs sélectionnés)
  {
    id: 'ti-application-notes',
    name: 'TI Application Notes NE555',
    url: 'https://www.ti.com/lit/an/slva057/slva057.pdf',
    type: 'http',
    category: 'application_note',
  },
  // PCB Parts MCP
  {
    id: 'pcb-parts-mcp',
    name: 'PCB Parts MCP',
    url: 'https://www.pcb-mcp.com/',
    type: 'http',
    category: 'component',
  },
  // IPC Standards (résumés publics)
  {
    id: 'ipc-standards',
    name: 'IPC-2221 Standards',
    url: 'https://www.ipc.org/standards',
    type: 'http',
    category: 'standard',
  },
];

// Extraire le nom de domaine d'une URL
function getDomain(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return 'unknown';
  }
}

// Fonction principale de collecte
async function collectSources() {
  console.log('🔍 Début de la collecte des sources...\n');

  for (const source of SOURCES) {
    console.log(`\n📦 Source : ${source.name} (${source.id})`);
    console.log(`   Type: ${source.type}, Catégorie: ${source.category}`);

    try {
      await waitForRateLimit(getDomain(source.url));

      if (source.type === 'github') {
        // Téléchargement depuis GitHub
        console.log('   → Clonage/GitHub téléchargement...');
        // Pour l'instant, on télécharge la page d'accueil
        await downloadFile(source.url, path.join(RAW_ROOT, source.id, 'index.html'));
      } else if (source.type === 'http') {
        // Téléchargement direct
        const domain = getDomain(source.url);
        await waitForRateLimit(domain);
        
        const dateStr = new Date().toISOString().split('T')[0] ?? 'unknown-date';
        const filename = source.original_filename || 'document.pdf';
        const destPath = path.join(RAW_ROOT, source.id, dateStr, filename);
        
        const success = await downloadFile(source.url, destPath);
        if (success) {
          // Créer le métadonnées
          const meta: FileMeta = {
            source_id: source.id,
            retrieved_at: new Date().toISOString(),
            url: source.url,
            license: 'À déterminer',
            file_type: source.category,
            original_filename: path.basename(destPath),
            checksum_sha256: '',
            size_bytes: 0,
          };
          
          // Lire le fichier pour checksum
          if (fs.existsSync(destPath)) {
            const buffer = fs.readFileSync(destPath);
            meta.checksum_sha256 = calculateChecksum(buffer);
            meta.size_bytes = buffer.length;
          }
          
          const metaPath = destPath.replace(/\.\w+$/, '_metadata.json');
          fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2));
        }
      }
    } catch (error) {
      console.error(`❌ Erreur source ${source.id}:`, (error as Error).message);
    }
  }

  console.log('\n✅ Collecte terminée');
}

// Point d'entrée
(async () => {
  // S'assurer que le dossier raw existe
  fs.mkdirSync(RAW_ROOT, { recursive: true });
  await collectSources();
})();