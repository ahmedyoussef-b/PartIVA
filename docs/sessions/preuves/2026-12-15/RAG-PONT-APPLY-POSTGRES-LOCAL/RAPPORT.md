# RAG-PONT-APPLY-POSTGRES-LOCAL — Rapport

Date: 2026-12-17

## Objet

Appliquer la migration pont sur Postgres local `partiva_test` via variable d'environnement inline, sans modifier les configs `.env`/`.env.local`/`.env.test`/`schema.web.prisma`.

## PGI-1 — Connexion (inline env)

- Méthode: `$env:DATABASE_URL` (et DIRECT_URL/UNPOOLED) positionné en session PowerShell uniquement (URL locale masquée). Aucun fichier de config modifié.
- Commande: `prisma migrate status --schema prisma/schema.web.prisma` (implicite via migrate deploy). Connexion OK.
- Cible: PostgreSQL `partiva_test`, schema `public`, localhost:5432.

## PGI-2 — Apply migration

- Commande: `.\node_modules\.bin\prisma.cmd migrate deploy --schema prisma/schema.web.prisma` (avec env inline).
- Sortie brute (résumé): `42 migrations found in prisma/migrations` / `Applying migration 20261211103120_sync_web_schema_drift` / `Applying migration 20261217025218_add_pont_approvisionnement` / `All migrations have been successfully applied.`
- Note: `20261211103120_sync_web_schema_drift` était en attente et a été appliquée par `migrate deploy` (normal). La migration pont `20261217025218_add_pont_approvisionnement` appliquée également.

## PGI-3 — Vérification tables

- Requête (via Prisma client web + adapter pg, env inline): `SELECT table_name FROM information_schema.tables ...`
- Résultat: `[{"table_name":"cdc_references"},{"table_name":"pcb_component_catalog"},{"table_name":"rule_applications"},{"table_name":"rule_categories"},{"table_name":"rule_validations"},{"table_name":"rules"}]`
- 6 tables pont présentes.

## PGI-4 — Restauration env / preuve CLI postgres

- Env inline: variables définies uniquement dans les shells de commande (non persistées, aucun fichier modifié).
- Preuve CLI postgres: **non exécutée**. `scripts/rag/pont-run.ts` utilise `src/lib/prisma-local.ts` (client sqlite better-sqlite3) — pas de support postgres. Signalé.

## PGI-5 — Non-régression / typecheck

- `npm run typecheck`: **EXIT 0**.
- CDC: **14 files / 91 tests PASS**.
- PCB+API+RAG: **86 files / 806 tests PASS**.

## PGI-6 — Dettes / état

- `D-RAG-PONT-APPLY-POSTGRES` (Basse): **Close** (apply postgres local `partiva_test` fait, 6 tables vérifiées).
- `D-RAG-PONT-NON-EMIS` (Moyenne): partiellement résolu (reste Active — UI/endpoint A1 non validé; Neon distant toujours P1001).
- `D-RAG-PONT-CLI-NON-PROUVE` (Basse): partiellement résolu (reste Active — CLI postgres non prouvée; client local sqlite uniquement).
- `ETAT_COURANT.md` mis à jour.

## Verdict

**PASS** (migration pont appliquée sur postgres local partiva_test, tables vérifiées, configs intactes, non-régression verte).

## Limites

- Apply réalisé sur postgres local `partiva_test` (localhost), pas sur Neon distant (toujours P1001 depuis cette machine).
- Migration drift `20261211103120_sync_web_schema_drift` appliquée aussi (en attente).
- CLI enableDb postgres non prouvée (client local sqlite).
- A1-A5/A7 non validés. A6 validé périmètre pont uniquement. Pas d'endpoint. Pas de réseau. Pas de duplication `searchRag`.
