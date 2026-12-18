# UI-PILOT-TAURI-CDC1 — Rapport (PILOTAGE PARTIEL)

Date: 2026-12-17

## Objet

Pilotage UI (Option UI) + preuves. Tentative CDP Tauri WebView2, fallback Playwright sur Next.js localhost:3100 (même UI).

## Prérequis / constat

- `tauri dev` lancé par le coordinateur (logs fournis): Next prêt sur `http://localhost:3100`, webview Tauri démarrée (`target\debug\partiva-desktop.exe`), migration locale OK.
- CDP WebView2 attendu sur `http://localhost:9222/json/version` (**flag `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9222` posé**) : **aucune réponse**. `netstat` : port 9222 non écouté. Processus `msedgewebview2` présents (6). Conclusion: CDP non exposé malgré la variable d'env (cause non déterminée depuis CLI).
- Fallback utilisé: Playwright Chromium (headless) pilotant `http://localhost:3100` (même frontend Next servi au webview). **Ce n'est pas la webview Tauri CDP** (pas d'IPC Tauri), mais c'est la même UI.

## UP-1 — Postgres

- Toujours **P1001** depuis cette machine (`ep-flat-paper-b221l3fy-pooler...neon.tech:5432`). Non joignable.

## UP-4 — Pilotage UI (Playwright / localhost:3100)

- Login admin: OK (redirection `/admin/dashboard`).
- Navigation: `http://localhost:3100/admin/pcb/cmxcgfelq00002ofc4sty18if/workflow` (titre "PartIVA PCB Studio — Conception de cartes électroniques"). Page rendue (HTML ~62k).
- Captures: `screens/01-login.png`, `02-login-filled.png`, `03-after-login.png`, `04-workflow.png`, `06-final.png`, `07-dom-inspect.png`, `08-debug.png`.
- DOM inspect (état runtime): `buttonCount=2`, `testidCount=0`, `hasValidate=false`, `hasDegradedBadge=false` (`screens/dom-ui.json`).

## UP-5 — CDC-9..13 (preuves UI)

- Recherche source UI (`src/app/admin/pcb`, `src/components/**/*.tsx`): **aucune référence** à `specVerification|specRepair|specCompilation|clarificationQuestions|traceabilityMatrix`.
- Conclusion factuelle: CDC-9..13 ne sont **pas exposés dans l'UI** (backend/file-only). Preuve UI impossible dans l'état actuel du code UI. Preuves existantes = scripts directs / fichiers JSON (lots CDC-9..13).

## UP-6 — MGF UI

- `workflow-placement-degraded-badge` (`data-testid`): **non trouvé** dans le DOM runtime (count=0). Condition d'affichage code: placement fallback + non confirmé. État courant ne déclenche pas le badge.
- Bouton "Valider emplacement": **non trouvé** dans le DOM runtime (count=0, 2 boutons total). Condition d'affichage dépend de l'état sélection/placement.
- E2/E3 verdict/sections: non visibles dans le texte page capturé.

## Verdict par dette (aucune clôture)

- `D-CDC-SPEC-VERIFICATION-NON-PROUVE` (Moyenne): reste Active — CDC-9 non exposé UI (backend-only). Pas de preuve UI.
- `D-CDC-SPEC-REPAIR-NON-PROUVE` (Moyenne): reste Active — CDC-10 non exposé UI.
- `D-CDC-SPEC-COMPILATION-NON-PROUVE` (Moyenne): reste Active — CDC-11 non exposé UI.
- `D-CDC-CLARIFICATION-NON-PROUVE` (Moyenne): reste Active — CDC-12 non exposé UI.
- `D-CDC-TRACEABILITY-NON-PROUVE` (Moyenne): reste Active — CDC-13 non exposé UI.
- `D-UI-BADGE-DEGRADE-ABSENT` (Basse): reste partiellement résolue — badge non observé dans l'état runtime courant (pas de fallback déclenché).
- `D-UI-VALIDER-EMPLACEMENT-NON-PROUVE` (Basse): reste Active — bouton non observé dans l'état courant.
- `D-MGF-E2/E3-RULES-NON-PROUVE` (Moyenne): reste Active — verdict E2/E3 non visible dans l'état courant.

## Correctif démarrage divulgué (hors UI)

- `desktop/scripts/dev-server.cjs`: remplacement `npx prisma generate` -> binaire local `node_modules/.bin/prisma(.cmd)` (blocage npm EOVERRIDE). Correctif minimal démarrage, déjà appliqué.

## Blocages restants

- CDP WebView2 non exposé (9222 non écouté) malgré env var.
- Postgres P1001 depuis cette machine.
- CDC-9..13 backend-only (pas d'UI) => "preuve UI" impossible sans ajouter UI (changement code/produit).
- Badge/Valider E2/E3 conditionnels à un état runtime spécifique (fallback/selection) non reproduit automatiquement.

## Tentative RAG-PONT-APPLY-POSTGRES (2026-12-17, suite)

- Coordinateur: "postgres réellement joignable" + capture pgAdmin (Local PG18, DB partiva_test visible).
- Re-vérification depuis cette machine (brute): `prisma migrate status --schema prisma/schema.web.prisma` (config par défaut / env Neon) => **P1001** (neon.tech:5432 injoignable).
- .env/.env.local: DATABASE_URL/DIRECT_URL/DATABASE_URL_UNPOOLED => NEON_REMOTE. .env: DATABASE_URL_LOCAL => SQLITE_FILE.
- .env.test: DATABASE_URL => LOCALHOST détecté, mais test avec cette valeur => **P1013** ("The provided database string is invalid. The scheme is not recognized in database URL"). Connexion locale non utilisable telle quelle.
- Aucun `psql` dans PATH.
- Verdict: **BLOQUÉ** (pas de connection string postgres locale valide/joignable disponible depuis cet environnement). Apply postgres non exécuté. Aucun changement code/schema.
