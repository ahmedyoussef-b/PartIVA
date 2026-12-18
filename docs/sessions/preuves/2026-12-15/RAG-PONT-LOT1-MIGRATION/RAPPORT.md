# RAG-PONT-LOT1-MIGRATION — Rapport

Date: 2026-12-17

## Objet

Lot 1 pont d'approvisionnement (A6 validé par décision coordinateur dans prompt): créer migration Prisma pour les 6 tables pont. 

## PL1-1 — PONT_APPROVISIONNEMENT.md (spec)

- Spec: `docs/roadmap/PONT_APPROVISIONNEMENT.md` liste les 6 tables cibles: `Rule`, `RuleCategory`, `RuleApplication`, `RuleValidation`, `CdcReference`, `ComponentCatalog` (section 4). La spec ne définit pas le schéma détaillé des champs.
- Champs de référence utilisés (source: `docs/roadmap/ROADMAP_EVOLUTION.md` lignes 275-280): RuleApplication(rule_id, project_id, inputs, outputs, applied_at, applied_by), RuleValidation(rule_id, test_case, expected_output, actual_output, status, tested_at), CdcReference(function, name, context, source_url, version, status).
- Constat: **3 tables existaient déjà** dans les 3 schémas Prisma (`Rule`, `RuleCategory`, `ComponentCatalog`). **3 manquantes** (`RuleApplication`, `RuleValidation`, `CdcReference`).

## PL1-2 — Migration / schéma

- Modèles ajoutés (3 schémas: `prisma/schema.prisma`, `prisma/schema.web.prisma`, `prisma/schema.desktop.prisma`):
  - `RuleApplication` (id, ruleId FK->Rule, projectId?, inputs Json?, outputs Json?, appliedAt, appliedBy?) + indexes ruleId/projectId.
  - `RuleValidation` (id, ruleId FK->Rule, testCase Json?, expectedOutput Json?, actualOutput Json?, status default pending, testedAt?) + index ruleId.
  - `CdcReference` (id, function?, name, context?, sourceUrl?, version?, status default active, createdAt, updatedAt).
- Relations ajoutées sur `Rule`: `applications RuleApplication[]`, `validations RuleValidation[]`.
- Migration SQL créée (postgres, conforme aux migrations existantes): `prisma/migrations/20261217025218_add_pont_approvisionnement/migration.sql`.

## PL1-3 — Application migration

- `prisma migrate deploy --schema prisma/schema.web.prisma` => **ÉCHEC** (P1001: DB postgres `ep-flat-paper-b221l3fy-pooler.c-6.eu-central-1.aws.neon.tech:5432` injoignable dans cet environnement).
- `prisma db push --schema prisma/schema.prisma` (sqlite local) => **BLOQUÉ** par garde harness Prisma (action DB destructive/risquée interdite sans consentement utilisateur explicite).
- **Migration non appliquée sur DB.**

## PL1-4 — Tests

- `src/lib/rag/pont-migration.test.ts` (4 tests, DB-indépendants): présence des 3 nouveaux modèles dans les 3 schémas; présence des 3 modèles préexistants; migration SQL contient tables/index/FK; relations Rule.
- Résultat: **1 file / 4 tests PASS**.
- **Non fait (bloqué):** tests DB Prisma client (insertion/lecture/relations) demandés par prompt — nécessitent DB appliquée + consentement.

## PL1-5 — Non-régression / validate / typecheck

- `prisma validate --schema prisma/schema.web.prisma` => **EXIT 0** (`The schema at prisma\schema.web.prisma is valid 🚀`).
- `prisma validate --schema prisma/schema.prisma` => **EXIT 0**.
- `prisma generate --schema prisma/schema.web.prisma` => **OK** (client généré).
- Tests CDC: **12 files / 62 tests PASS**.
- Tests PCB+API+RAG: **84 files / 793 tests PASS** (inclut pont-migration.test.ts).
- `npm run typecheck` => **EXIT 0**.

## PL1-6 — Dettes / état

- `D-RAG-PONT-NON-EMIS` (Moyenne): **partiellement résolu** (migration créée, 3 modèles ajoutés, A6 validé pour pont) — reste Active (migration non appliquée DB, scripts pont absents).
- `ETAT_COURANT.md` mis à jour.

## Verdict

**PASS PARTIEL / BLOCKED APPLY**. Livrables OK: schémas 3 fichiers + migration SQL + validate/generate + tests schema/SQL. Bloqué: application DB (pas de postgres joignable; db push sqlite bloqué par garde harness) et tests DB insertion/lecture Prisma.

## Anomalies / limites

- 3/6 tables pont existaient déjà (Rule, RuleCategory, ComponentCatalog) — pas recréées.
- Schéma détaillé des 3 nouvelles tables basé sur `ROADMAP_EVOLUTION.md` (spec PONT_APPROVISIONNEMENT.md ne définit pas les champs) — risque de dérive mineure, à valider.
- Migration non appliquée sur DB réelle.
- Pas de scripts pont (LOT2).
- A6 validé uniquement pour le périmètre pont (décision coordinateur). A1-A5/A7 non présentés comme validés.
- Aucun endpoint ajouté. Aucune duplication `searchRag`. Aucun téléchargement réseau.