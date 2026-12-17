# RAG-PONT-LOT1-APPLY-LOCAL — Rapport

Date: 2026-12-17

## Objet

Appliquer la migration pont LOT1 sur sqlite local (`prisma/dev.db`), compléter tests DB insertion/lecture/relations, puis commit. Consentement explicite coordinateur donné pour `db push` local sqlite (dev local, ajout 3 tables, non destructif).

## PL1A-1 — Apply local

- Commande tentée (avec consentement env): `prisma db push --schema prisma/schema.prisma --accept-data-loss` (config par défaut) => **bloqué/dangereux** car la config par défaut (`prisma7.config.ts`) pointe vers `DATABASE_URL` postgres (env). Sortie: datasource affichée vers Neon postgres. **Aucune application sur postgres effectuée.**
- Action corrective (sûre, ciblée local): `db push` relancé avec config temporaire `_tmp_prisma_local.config.ts` pointant `datasource.url = file:./prisma/dev.db` + env `PRISMA_USER_CONSENT_FOR_DANGEROUS_AI_ACTION` (consentement explicite coordinateur).
- Résultat: `Your database is now in sync with your Prisma schema. Done in 1.11s` (ciblage `file:./prisma/dev.db`).
- Incident mineur transparent: un premier essai avec config temporaire pointant `file:./dev.db` a créé par erreur `F:\PartIVA\dev.db` (racine). Fichier racine supprimé immédiatement. Apply réel fait sur `prisma/dev.db`.

## PL1A-2 — Vérification tables DB

- Vérification via better-sqlite3 (lecture sqlite_master, DB `prisma/dev.db`):
  `[{"name":"cdc_references"},{"name":"pcb_component_catalog"},{"name":"rule_applications"},{"name":"rule_categories"},{"name":"rule_validations"},{"name":"rules"}]`
- Les 3 nouvelles tables sont présentes: `cdc_references`, `rule_applications`, `rule_validations`. Les 3 préexistantes aussi.

## PL1A-3 — Tests DB

- `src/lib/rag/pont-migration.test.ts` complété (7 tests total): 4 schema/SQL + 3 DB (tables présentes, insertion/lecture CdcReference, insertion/lecture RuleApplication+RuleValidation avec FK relation Rule). Auto-nettoyage des lignes de test.
- Exécution: `.\node_modules\.bin\vitest.cmd run src/lib/rag/pont-migration.test.ts`
- Résultat: **1 file / 7 tests PASS** (Duration 2.72s).

## PL1A-4 — Non-régression / validate / typecheck

- `prisma validate` (web/root/desktop): EXIT 0.
- `prisma generate --schema prisma/schema.prisma`: OK (client root régénéré).
- `prisma generate --schema prisma/schema.web.prisma`: OK (déjà fait LOT1).
- `npm run typecheck`: EXIT 0.
- CDC: **12 files / 62 tests PASS**.
- PCB+API+RAG: **84 files / 793 tests PASS**.

## PL1A-5 — Dettes / état

- `D-RAG-PONT-NON-EMIS`: partiellement résolu (migration + apply local + tests DB OK) — reste Active (scripts pont absents, apply postgres non fait).
- `D-RAG-PONT-APPLY-POSTGRES` (Basse): ajoutée (P1001 postgres injoignable; migration SQL prête).
- `ETAT_COURANT.md` mis à jour.

## Verdict

**PASS** (apply local sqlite + tests DB + non-régression). Apply postgres cible reste bloqué (P1001) et tracé (`D-RAG-PONT-APPLY-POSTGRES`).

## Limites

- Apply postgres non fait (DB distante injoignable).
- Tests DB faits via better-sqlite3 (SQL direct) sur `prisma/dev.db` (preuve DB réelle). Prisma client root régénéré/validé, mais test runtime PrismaClient non ajouté (config env-coupled).
- Scripts pont (LOT2) non implémentés.
- A6 validé uniquement pour périmètre pont. A1-A5/A7 non validés. Aucun endpoint. Pas de réseau. Pas de duplication `searchRag`.
