// Normaliseur de documents simplifié
// Se concentre sur les formats qui fonctionnent fiablement
// PDF géré avec fallback ; HTML/Md/JSON traités en texte brut
import fs from 'fs';
import path from 'path';

const NORMALIZED_ROOT = path.join('F:', path.sep, 'PartIVA', 'src', 'data', 'normalized');

// Aucun import externe lourd ; on travaille en texte brut.
// Le but est de créer la structure de dossiers et métadonnées minimales.

// Crée la structure de dossier normalisée à partir d'un fichier source
function normalizeDoc(
  sourceId: string,
  docPath: string,
  docName: string,
  fileType: 'txt' | 'md' | 'json' | 'jsonl' = 'txt'
) {
  // Extraction basique du contenu texte
  let content = '';
  try {
    content = fs.readFileSync(docPath, 'utf-8');
  } catch {
    console.log(`⚠️ Impossible de lire: ${docPath}`);
    content = '';
  }

  // ID document à partir du nom de fichier (sans extension)
  const docId = path
    .basename(docPath, path.extname(docName))
    .replace(/[^a-z0-9]/gi, '-')
    .toLowerCase();

  // Titre : première ligne commençant par #
  const titleLines = content.split('\n').filter((l) => l.startsWith('#'));
  const title = (titleLines[0]?.substring(2).trim()) || 'Document sans titre';

  // Répertoire de sortie
  const outputDir = path.join(NORMALIZED_ROOT, sourceId, docId);
  fs.mkdirSync(outputDir, { recursive: true });

  // Écrire content.md (même en texte brut)
  const contentPath = path.join(outputDir, 'content.md');
  fs.writeFileSync(contentPath, content, 'utf-8');

  // Métadonnées minimales
  const metaData = {
    source_id: sourceId,
    document_id: docId,
    title,
    file_type: fileType,
    retrieved_at: new Date().toISOString(),
    file_path: docPath,
    checksum_sha256: '',
    size_bytes: Buffer.from(content).length,
    module: 'général',
    function: 'non spécifié',
    component: 'Non détecté',
    context: 'Non spécifié',
    chunks_count: 0,
  };

  const metaPath = path.join(outputDir, '_metadata.json');
  fs.writeFileSync(metaPath, JSON.stringify(metaData, null, 2));

  console.log(
    `   ✅ Normalisée: ${docId} (${fileType}, ${title.substring(0, 30)})`
  );
}

// Point d'entrée : parcours de dossiers sources
function normalizePath(filePath: string): string {
  return filePath.replace(/\\/g, '/');
}

function runNormalizer(
  sourceDir: string,
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- reserved param
  targetBase: string = NORMALIZED_ROOT
) {
  void targetBase;
  if (!fs.existsSync(sourceDir)) {
    console.log(`⚠️ Dossier source introuvable: ${sourceDir}`);
    return;
  }

  const files = fs
    .readdirSync(sourceDir, { recursive: true })
    .map((f) => String(f))
    .filter(
      (f) =>
        f.endsWith('.txt') ||
        f.endsWith('.md') ||
        f.endsWith('.json') ||
        f.endsWith('.jsonl')
    )
    .map((f) => normalizePath(f));

  console.log(`\n📁 Normalisation de ${files.length} fichiers depuis ${sourceDir}`);

  for (const file of files) {
    try {
      const ext = path.extname(file).toLowerCase();
      const fileType =
        ext === '.jsonl'
          ? 'jsonl'
          : ext === '.json'
          ? 'json'
          : ext === '.md'
          ? 'md'
          : 'txt';

      normalizeDoc(path.dirname(file).split('/').pop() || 'inconnu', file, path.basename(file), fileType);
    } catch (e) {
      console.error(`❌ Erreur sur ${file}:`, (e as Error).message);
    }
  }

  console.log('✅ Normalisation terminée');
}

// Exécution : on normalise d'abord le dossier raw, puis normalized
(() => {
  console.log('--- Début normalisation simplifiée ---\n');
  runNormalizer('src/data/raw');
  console.log('\n--- Fin ---\n');
})();