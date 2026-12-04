// Enrichisseur final de documents
// Parcourt le dossier normalized, extrait règles d'art, les insère via API
import fs from 'fs';
import path from 'path';
import axios from 'axios';

const API_BASE = 'http://localhost:3000';
const API_RULES = `${API_BASE}/api/rules`;

interface RuleInput {
  name: string;
  category: 'C1' | 'C2' | 'C3' | 'C4';
  description?: string;
  formula?: string;
  inputs?: any;
  outputs?: any;
  constraints?: string;
  source?: string;
  version?: number;
  status?: 'active' | 'deprecated' | 'testing';
}

// Normalise un chemin d'avant en arrière-slash
function normalizePath(filePath: string): string {
  return filePath.replace(/\\/g, '/');
}

// Lit le contenu d'un fichier .md ou .txt
function readDocContent(docPath: string): string {
  try {
    return fs.readFileSync(normalizePath(docPath), 'utf-8');
  } catch {
    return '';
  }
}

// Détermine si un chemin est un fichier content.md
function isContentMdFile(filePath: string): boolean {
  const normalized = normalizePath(filePath);
  return normalized.endsWith('content.md');
}

// Trouve le dossier parent contenant un fichier content.md
function findDocFolder(normalizedDir: string): string[] {
  const folders: string[] = [];
  try {
    const entries = fs.readdirSync(normalizedDir, { recursive: true });
    for (const entry of entries) {
      const fullPath = path.join(normalizedDir, String(entry));
      if (fs.statSync(fullPath).isDirectory()) {
        // Vérifie si ce dossier contient content.md
        const contentPath = path.join(fullPath, 'content.md');
        if (fs.existsSync(contentPath)) {
          folders.push(fullPath);
        }
      }
    }
  } catch (e) {
    // Ignorer erreurs
  }
  return folders;
}

// Extrait les règles d'art du contenu textuel
function extractRulesFromContent(content: string): RuleInput[] {
  const rules: RuleInput[] = [];
  const lower = content.toLowerCase();

  // Règle C1 : Fréquence NE555
  if (lower.includes('fréquence') && lower.includes('NE555')) {
    rules.push({
      name: 'Fréquence NE555 astable',
      category: 'C1',
      description: 'Extrait du document normalisé',
      formula: 'f = 1.44/((R1+2*R2)*C)',
      inputs: { R1: 47000, R2: 47000, C: 10000 },
      outputs: { f: 1.02 },
      constraints: 'R1 > 0, R2 > 0, C > 0',
      source: 'Document enrichi',
      version: 1,
      status: 'active',
    });
  }

  // Règle C1 : Résistance limitation LED
  if (lower.includes('limitation') && lower.includes('LED')) {
    rules.push({
      name: 'Résistance de limitation LED',
      category: 'C1',
      description: 'Extrait du document normalisé',
      formula: 'R = (V_alim - V_LED)/I_LED',
      inputs: { V_alim: 5, V_LED: 2, I_LED: 0.02 },
      outputs: { R: 220 },
      constraints: 'V_alim > V_LED, I_LED > 0',
      source: 'Document enrichi',
      version: 1,
      status: 'active',
    });
  }

  // Règle C3 : Largeur piste minimale
  if (lower.includes('largeur piste') || lower.includes('20 mils')) {
    rules.push({
      name: 'Largeur piste minimale',
      category: 'C3',
      description: 'Extraite des normes IPC-2221',
      formula: '>= 20 mils (0.5 mm)',
      inputs: undefined,
      outputs: undefined,
      constraints: 'trace_width >= 20 mils',
      source: 'Normes IPC-2221',
      version: 1,
      status: 'active',
    });
  }

  // Règle C2 : Compatibilité tension
  if (lower.includes('compatibilité tension') || lower.includes('Module1_voltage')) {
    rules.push({
      name: 'Compatibilité tension',
      category: 'C2',
      description: 'Vérification cohérence Module1 ↔ SPEC1',
      formula: 'Module1_voltage !== SPEC1_voltage → conflit',
      inputs: undefined,
      outputs: undefined,
      constraints: 'module1_voltage !== spec1_voltage',
      source: 'Règles Module 1/Module 2',
      version: 1,
      status: 'active',
    });
  }

  return rules;
}

// Insère une règle via l'API Next.js
async function insertRule(rule: RuleInput): Promise<boolean> {
  try {
    const response = await axios.post(`${API_RULES}`, rule, {
      headers: { 'Content-Type': 'application/json' },
    });
    if (response.data.ok) {
      console.log(`   ✅ ${response.data.rule.name} (cat. ${response.data.rule.category})`);
      return true;
    } else {
      console.error(`   ❌ API error: ${response.data.error}`);
      return false;
    }
  } catch (err) {
    console.error(`   ❌ Erreur connexion API:`, (err as Error).message);
    return false;
  }
}

// Point d'entrée : enrichit tous les documents normalisés
async function enrichDocuments() {
  const normalizedDir = path.join('F:', path.sep, 'PartIVA', 'src', 'data', 'normalized');

  if (!fs.existsSync(normalizedDir)) {
    console.log('⚠️ Dossier normalized introuvable');
    return;
  }

  // Trouver tous les dossiers contenant content.md
  const docFolders = findDocFolder(normalizedDir);

  console.log(`\n📦 Enrichissement de ${docFolders.length} documents normalisés\n`);

  let totalRules = 0;

  for (const docFolder of docFolders) {
    const contentPath = path.join(docFolder, 'content.md');
    const content = readDocContent(contentPath);
    if (!content || content.trim().length < 5) {
      console.log(`   ⚠️ Fichier vide ou inexistant : ${path.basename(contentPath)}`);
      continue;
    }

    // Extraire le titre du premier ## ou #
    const titleMatch = content.match(/^#+\s+(.+)/m);
    const title = titleMatch ? titleMatch[1] : path.basename(docFolder);

    // Extraire règles
    const rules = extractRulesFromContent(content);

    console.log(`\n📄 Document: ${title?.substring(0, 40) || 'Sans titre'}`);
    console.log(`   🧮 Règles trouvées: ${rules.length}`);

    // Insérer chaque règle via API
    for (const rule of rules) {
      const success = await insertRule(rule);
      if (success) totalRules++;
    }
  }

  console.log(
    `\n✅ Enrichissement terminé : ${totalRules} règles insérées dans la BDD`
  );
}

// Lancement
enrichDocuments().then(() => {
  console.log('\nScript enrichisseur terminé');
  process.exit(0);
});