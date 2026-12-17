# RAG-PONT-LOT2-SCRIPTS — Rapport

Date: 2026-12-17

## Objet

LOT2 pont d'approvisionnement (A6 validé pour pont). Implémenter les 5 couches du pipeline (collector, normalizer, enricher, router, indexer, pipeline) + tests. Local-only / no-network / additif.

## PL2-1 — Spec

- `docs/roadmap/PONT_APPROVISIONNEMENT.md` relu: 5 couches (Collecteur, Normaliseur, Enrichisseur, Routeur, Indexeur) + 6 tables cibles (`Rule`, `RuleCategory`, `RuleApplication`, `RuleValidation`, `CdcReference`, `ComponentCatalog`) + format règle structuré.
- Contraintes respectées: no-network, pas d'invention, additif, pas d'endpoint.

## PL2-2..PL2-7 — Scripts créés

- `src/lib/rag/pont-types.ts` (types partagés)
- `src/lib/rag/pont-collector.ts` — scan local (`rag_data/`, `src/lib/rag/fixtures/electrical/`), hash SHA256, provenance locale, no network.
- `src/lib/rag/pont-normalizer.ts` — lecture/normalisation texte, titre, docType/collectionHint, chunking déterministe.
- `src/lib/rag/pont-enricher.ts` — extraction déterministe (règles R-*, références CDC, composants fixture), `needs_review` explicite, aucune invention.
- `src/lib/rag/pont-router.ts` — routage vers cibles RAG (`rag_cdc`/`rag_spec`) + Prisma payload (RuleCategory/Rule/CdcReference/ComponentCatalog). `RuleApplication/RuleValidation` = `[]` (jamais inventés).
- `src/lib/rag/pont-indexer.ts` — écrit artefacts JSON route (`*.route.json`); DB upsert optionnel (guardé par `enableDb`+prisma client) ; **ne mute pas les index rag_data existants** (safe/additif).
- `src/lib/rag/pont-pipeline.ts` — orchestration collect→normalize→enrich→route→index, `dryRun` par défaut, `noNetwork: true`.

## PL2-8 — Tests

- `src/lib/rag/pont-pipeline.test.ts` : **6 tests PASS**.
  - collecte locale fixtures (déterministe, no network)
  - normalisation fixture datasheet -> rag_spec + chunks
  - enrichissement composant fixture + no invention
  - routage rag_spec + componentCatalog + RuleApplication/RuleValidation vides
  - pipeline dryRun résumé déterministe
  - pipeline outputDir écrit manifest + artefacts route.json

## PL2-9 — Preuve runtime (script direct)

- Commande: `tsx _tmp_rt.mts` (script direct, dryRun, no-network) sur roots `rag_data` + `src/lib/rag/fixtures/electrical`.
- Résultat brut (résumé): `{"projectId":"cmxcgfelq00002ofc4sty18if","collected":44,"normalized":44,"rules":1,"references":9,"components":6,"needsReview":10,"rag":44,"warnings":0}`
- Artefact: `docs/sessions/preuves/2026-12-15/RAG-PONT-LOT2-SCRIPTS/runtime.json`.

## PL2-10 — Non-régression / validate / typecheck

- `npm run typecheck`: **EXIT 0**.
- `prisma validate` (web/root/desktop): OK (non ré-exécuté dans ce lot; schéma inchangé depuis LOT1).
- CDC (`src/lib/cdc` + cdc-gate/cdc-quality): **14 files / 91 tests PASS**.
- PCB+API+RAG: **85 files / 802 tests PASS**.

## PL2-11 — Dettes / état

- `D-RAG-PONT-NON-EMIS`: partiellement résolu (LOT2 scripts créés) — reste Active (scripts non intégrés UI/runtime produit, apply postgres non fait).
- `D-RAG-PONT-SCRIPTS-NON-PROUVE` (Moyenne): ajoutée (preuve script direct seulement, pas UI/endpoint; indexeur dryRun/no-mutation).
- `ETAT_COURANT.md` mis à jour.

## Verdict

**PASS** (scripts 5 couches + tests + runtime proof local no-network + non-régression + typecheck).

## Limites

- Pipeline prouvé en script direct (dryRun) uniquement; pas de preuve UI/endpoint.
- Indexeur ne mute pas `rag_data` existant et n'a pas été exercé en DB-upsert réel (optionnel).
- Apply postgres toujours non fait (`D-RAG-PONT-APPLY-POSTGRES`).
- Extraction enrichisseur heuristique/déterministe (règles R-*, refs CDC, composants fixtures) — couverture partielle, `needs_review` conservé.
- A1-A5/A7 non validés. Aucun endpoint. Pas de réseau. Pas de duplication `searchRag`.
