// Script de synchronisation des règles d'art
// Synchronise via l'API Next.js vers la BDD Locale (SQLite Tauri)
// Utilise les APIs Next.js existantes: GET/POST /api/rules
import Database from 'better-sqlite3';

// Configuration de la base locale (SQLite pour Tauri)
const localDb = new Database(process.env.DATABASE_URL_LOCAL || 'file:F:/PartIVA/prisma/dev.db');

// Types pour les règles
interface RuleCategory {
  id: string;
  name: string;
}

interface Rule {
  id: string;
  name: string;
  description?: string;
  formula?: string;
  inputs?: unknown;
  outputs?: unknown;
  constraints?: string;
  source?: string;
  version: number;
  status: 'active' | 'deprecated' | 'testing';
  category: RuleCategory;
}

// Récupérer toutes les règles de l'API Web
async function getWebRules(): Promise<Rule[]> {
  const response = await fetch('http://localhost:3000/api/rules', {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Erreur API: ${response.statusText}`);
  }

  const data = await response.json();
  return data.rules || [];
}

// Synchroniser les règles vers la BDD Locale
async function syncRules() {
  console.log('🔄 Début de la synchronisation API → Locale...');
  
  try {
    // 1. Récupérer les règles depuis l'API Web
    const webRules = await getWebRules();
    console.log(`📊 ${webRules.length} règles trouvées via API`);
    
    // 2. Pour chaque règle, vérifier la synchronisation locale
    for (const webRule of webRules) {
      // Vérifier si la règle existe en local (par nom + catégorie)
      const localRule = localDb.prepare(
        'SELECT id FROM rule WHERE name = ? AND category_id = (SELECT id FROM rule_category WHERE name = ?)'
      ).get(webRule.name, webRule.category.name);
      
      if (!localRule) {
        // === CRÉATION en local ===
        console.log(`➕ Création de la règle locale : ${webRule.name}`);
        
        // Vérifier/creating la catégorie
        let catId = localDb.prepare(
          'SELECT id FROM rule_category WHERE name = ?'
        ).get(webRule.category.name)?.id;
        
        if (!catId) {
          const result = localDb.prepare(
            'INSERT INTO rule_category (id, name) VALUES (?, ?)'
          ).run(null, webRule.category.name);
          catId = result.lastInsertRowid?.toString() || String(Date.now());
        }
        
        // Insérer la règle dans SQLite
        localDb.prepare(`
          INSERT INTO rule (id, name, description, formula, inputs, outputs, constraints, source, version, status, category_id)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          webRule.id,
          webRule.name,
          webRule.description,
          webRule.formula,
          JSON.stringify(webRule.inputs),
          JSON.stringify(webRule.outputs),
          webRule.constraints,
          webRule.source,
          webRule.version,
          webRule.status,
          catId
        );
        
      } else if (localRule.version !== webRule.version || localRule.status !== webRule.status) {
        // === MISE À JOUR en local ===
        console.log(`🔄 Mise à jour de la règle : ${webRule.name}`);
        localDb.prepare(`
          UPDATE rule 
          SET version = ?, status = ?, formula = ?, inputs = ?, outputs = ?, constraints = ?, source = ?
          WHERE id = ?
        `).run(
          webRule.version,
          webRule.status,
          webRule.formula,
          JSON.stringify(webRule.inputs),
          JSON.stringify(webRule.outputs),
          webRule.constraints,
          webRule.source,
          localRule.id
        );
      }
    }
    
    // 3. Supprimer les règles locales qui n'existent plus en Web
    const webRuleNames = new Set(webRules.map(r => r.name));
    const localRules = localDb.prepare('SELECT id, name FROM rule').all();
    
    for (const localRule of localRules) {
      if (!webRuleNames.has(String(localRule.name))) {
        console.log(`❌ Suppression de la règle locale : ${localRule.name}`);
        localDb.prepare('DELETE FROM rule WHERE id = ?').run(localRule.id);
      }
    }
    
    console.log('✅ Synchronisation API → Locale terminée');
    
  } catch (error) {
    console.error('❌ Erreur lors de la synchronisation:', error);
    throw error;
  }
}

// Point d'entrée principal
(async () => {
  await syncRules();
  localDb.close();
  process.exit(0);
})();