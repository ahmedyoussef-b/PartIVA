// Backfill `catalogId` sur les composants PCB à partir du catalogue local.
// Objectif : fiabiliser le lien stock/prix (PcbComponent.catalogId → ComponentPrice)
// au lieu de dépendre de l'appariement par nom à la volée dans board/render.
//
// Clé d'appariement : le nom composant ("100nF", "10µF", "330Ω") est normalisé
// (µ→u, Ω retiré) puis recherché par INCLUSION dans le nom catalogue
// ("Condensateur 100nF", "Résistance 330R") ; on ne retient qu'un candidat UNIQUE.
//
// Usage : node scripts/backfill-catalog-ids.cjs [--dry-run]
const Database = require('better-sqlite3');

const dryRun = process.argv.includes('--dry-run');
const db = new Database('prisma/dev.db');

const normalize = (v) =>
  String(v || '')
    .replace(/[µμ]/g, 'u')
    .replace(/[ΩΩ]/gi, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

const components = db
  .prepare('SELECT id, reference, name, catalogId FROM pcb_components WHERE catalogId IS NULL')
  .all();
const catalogs = db.prepare('SELECT id, name FROM pcb_component_catalog').all();
const normalizedCatalogs = catalogs
  .map((c) => ({ id: c.id, key: normalize(c.name) }))
  .filter((c) => c.key);

const update = db.prepare('UPDATE pcb_components SET catalogId = ? WHERE id = ?');
let updated = 0;
const examples = [];
const run = db.transaction(() => {
  for (const comp of components) {
    const key = normalize(comp.name);
    if (!key) continue;
    const candidates = normalizedCatalogs.filter((c) => c.key.includes(key) || key.includes(c.key));
    if (candidates.length !== 1) continue;
    const catalogId = candidates[0].id;
    if (!dryRun) update.run(catalogId, comp.id);
    updated += 1;
    if (examples.length < 5) examples.push({ reference: comp.reference, name: comp.name, catalogId });
  }
});
run();

console.log(JSON.stringify({ dryRun, scanned: components.length, catalogEntries: catalogs.length, updated, examples }, null, 2));
