# RAG-ELK-LOT1 — Collecte datasheets locale + manifest hash/source

Date: 2026-12-16
Spec: `docs/roadmap/RAG_ELECTRICAL_KNOWLEDGE.md` (§5 LOT1)
Arbitrage: collecte locale seulement (pas de téléchargement réseau). Pas Prisma (A6). Pas nouvel endpoint (A1).

## L1-1 Spec
- RAG-ELK-LOT1: "Collecte datasheets | références composants (U1/C1/C2/D1/LDO) | documents bruts + métadonnées provenance | manifest fichiers/hash/source".
- Contraintes spec: aucune valeur inventée; `null`/`needs_review` si absent; source_references obligatoire quand valeur non-null.

## L1-2 Implémentation
- `src/lib/rag/electrical-knowledge.ts`
  - `collectDatasheetsLocal(refs, options)` scanne `rag_data/**/*.meta.json` local, matche refs par mots-clés (NE555/AMS1117 spécifiques; génériques uniquement si `document_type=datasheet`), produit manifest.
  - Types: `DatasheetManifestEntry` (ref, component, source, sourceType, hash sha256, path, contentPath, metaPath, collectedAt, matchedBy), `DatasheetManifestUnknown` (ref, reason, searchedPaths), `DatasheetManifest`.
  - Hash SHA256 déterministe du fichier contenu. Aucune valeur électrique extraite (LOT2).

## L1-3 Tests
`src/lib/rag/electrical-knowledge.test.ts` — 5/5 PASS
- collecte NE555 pour U1 (manifest traçable)
- unknowns explicites quand datasheet absente (C1/D1)
- hash déterministe
- manifest vide (aucune ref)
- ref inconnue => unknown explicite

## L1-4 Preuve runtime (script direct)
Commande: `npx tsx docs/sessions/preuves/2026-12-15/RAG-ELK-LOT1/_runtime.mjs`
Projet: `cmxcgfelq00002ofc4sty18if`, refs: `U1,C1,C2,D1,LDO`

Résultat (runtime.json):
- U1 -> `rag_data/rag_spec/datasheet/spec_ne555-timer-datasheet-ti.cf9axu.md` (source=url, matchedBy=ne555, hash=24eb7c4...52a9)
- LDO -> `rag_data/rag_spec/datasheet/spec_ams1117-ldo-regulator-datasheet.cfedwt.md` (source=url, matchedBy=ams1117, hash=3ed2b14...43c7)
- C1 -> unknown (Aucune datasheet locale trouvée dans rag_data pour C1 (collecte locale uniquement))
- C2 -> unknown
- D1 -> unknown

## L1-5 Non-régression + typecheck
- `vitest run src/lib/pcb src/app/api/pcb src/lib/rag/electrical-knowledge.test.ts` => **78 files / 762 tests PASS**.
- `npm run typecheck` => EXIT 0.

## L1-6 Docs
- `docs/etat/DETTES.md`: ajout `D-RAG-ELK-LOT1-NON-PROUVE` (Moyenne), `D-RAG-ELK-LOT1-COLLECTE-LOCALE` (Basse). `D-NET-PIN-DATA-ABSENT` inchangée (Haute, ouverte).
- `docs/roadmap/ROADMAP_EVOLUTION.md`: section RAG-ELK-LOT1 ajoutée.
- `docs/etat/ETAT_COURANT.md`: LOT1 clos, prochaine étape RAG-ELK-LOT2.

## L1-7 Commit
Voir git log/show ci-dessous.

## Vigilance / transparence
- Un faux positif initial a été détecté pendant la preuve runtime: matching sous-chaîne faisait correspondre D1 à `cdc_doc-md.cd1lyk.md` (id contenant "d1"). Correction appliquée avant commit: match par token borné + rejet des génériques hors `document_type=datasheet`. Après correction: D1 = unknown (attendu, pas de datasheet LED locale).
- U1/LDO matchés sur datasheets locales existantes (TI NE555, AMS1117). C1/C2/D1 sans datasheet locale => unknowns explicites (pas d'invention).
- LOT1 ne débloque pas `D-NET-PIN-DATA-ABSENT` (extraction électrique = LOT2).

## Verdict
**VERT** (collecte locale + manifest traçable + 5 tests + preuve runtime + non-régression + typecheck + dettes tracées). LOT1 limité à collecte locale (arbitrage).