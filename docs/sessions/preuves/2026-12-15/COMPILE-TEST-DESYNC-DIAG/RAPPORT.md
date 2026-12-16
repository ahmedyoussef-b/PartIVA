# COMPILE-TEST-DESYNC-DIAG (read-only)

Date: 2026-12-16
Fichier: `src/app/api/pcb/requirements/compile/route.test.ts` (5/15 FAIL, 10 PASS)
Dette: `D-COMPILE-TEST-DESYNC` (Basse, Active)

## 1) Dette (docs/etat/DETTES.md)

- `D-COMPILE-TEST-DESYNC` - Tests compile/route.test.ts désalignés du code (Basse, Active)
- Cause (2026-12-15, CDC-2): 5/15 échecs (attend "CONTRAINTES D'EXCLUSION FORMELLES" vs prompt actuel "INTERDICTIONS ABSOLUES...", attend cache key `pcb:compile:v5:` vs `v7`, et 3 assertions de forme/comportement désalignées). CDC-2 a seulement ajouté mock `searchRag`; échecs non causés par CDC-2 mais préexistants/desync.
- Condition de résolution: aligner tests ou code sur un contrat confirmé, puis revalider 15/15.

## 2) Exécution brute

Commande: `.\node_modules\.bin\vitest.cmd run src/app/api/pcb/requirements/compile/route.test.ts --reporter=verbose`
Sortie complète: `docs/sessions/preuves/2026-12-15/COMPILE-TEST-DESYNC-DIAG/test-output.txt` (426 lignes)

Résultat:
- Test Files: 1 failed (1)
- Tests: **5 failed | 10 passed (15)**

## 3) Les 5 échecs (preuves brutes)

### F1 (ligne test 72-90) — prompt texte stale
- Test: `envoie un prompt basé sur le schéma canonique avec contraintes, sans invention`
- Assertion: `expect(prompt).toContain("CONTRAINTES D'EXCLUSION FORMELLES")`
- Reçu: prompt commence par `Tu es un ingénieur électronique expert...` et contient `INTERDICTIONS ABSOLUES...` (route `buildPrompt`, route.ts:108)
- Cause: texte du prompt changé (v7+), test pin sur ancienne chaîne.

### F2 (ligne test 92-106) — statut réponse changé
- Test: `normalise les réponses (blockId serveur), complète les requis manquants`
- Assertion: `expect(mainFunctions).toMatchObject({ blockId: 'functions', status: 'to_verify' })` (commentaire: "status conservé (M1 ne confirme jamais)")
- Reçu: `status: 'proposed'`
- Cause: contrat de statut changé dans le code; test attend ancien comportement.

### F3 (ligne test 108-130) — réponse interdite non remplacée
- Test: `signale une interdiction réintroduite sans mise en cache`
- Assertion: `expect(comm?.answer).toContain('À préciser')` (status `to_verify` OK ligne 127)
- Reçu: `answer: 'WiFi'` (status to_verify bien présent)
- Cause: le code marque to_verify mais conserve la réponse interdite; test attend remplacement par "À préciser".

### F4 (ligne test 132-152) — setCache appelé (v8 delta/global)
- Test: `conserve les conflits liés à une interdiction et marque le champ à vérifier`
- Assertion: `expect(setCache).not.toHaveBeenCalled()`
- Reçu: 2 appels `setCache` (`pcb:compile:v8:global:hash`, puis `pcb:compile:v8:init:hash`) avec answers/conflicts.
- Cause: route écrit les snapshots v8 delta/global/init sur le chemin global (route.ts:461-469 / 472-473) avant/indépendamment du gate cache v7 `if (!needsReview) await setLlmCacheAsync(cacheKey, ...)` (route.ts:502). Le test ne connaît pas les clés v8.

### F5 (ligne test 154-171) — version clé cache
- Test: `utilise un cache v5 et ne rappelle pas le LLM sur cache hit`
- Assertion: `expect(String(getCache.mock.calls[0]?.[0])).toContain('pcb:compile:v5:')`
- Reçu: `pcb:compile:v7:hash`
- Cause: route utilise `COMPILE_CACHE_VERSION` implicite v7 (`pcb:compile:v7:...`, route.ts:229). Test stale.

## 4) Preuve côté route (contrat actuel)

- `route.ts:229`: `const cacheKey = \`pcb:compile:v7:${hashKey(...)}\`;` (v7)
- `route.ts:108`: prompt contient `INTERDICTIONS ABSOLUES (extraites mot pour mot du texte du client) :` (pas "CONTRAINTES D'EXCLUSION FORMELLES")
- `route.ts:461-469`: global path écrit snapshots v8 block + `deltaGlobalKey` + `deltaInitKey` (inconditionnel sur ce chemin)
- `route.ts:502`: seul le cache v7 global est conditionné par `!needsReview`
- Tests passants du même fichier utilisent déjà v7/v8 (`C.1-C.6 answers injection` => v7 stable; `M2.2` => snapshots v8; etc.), confirmant que la route est la source de vérité.

## 5) Analyse

- 5/5 échecs sont des **désalignements test-vs-code** (tests stale), pas des régressions fonctionnelles introduites par CDC-2.
- Les 10/15 tests passants (dont C.1-C.6, M1 suspect-links, M2.2, M2.4, C6 global reinjection) couvrent le contrat actuel v7/v8.
- Aucun changement de code route nécessaire sur la base de ces échecs seuls.

## 6) Périmètre de correction proposé (sans coder)

Option A (recommandée, minimale): **aligner les 5 tests sur le contrat route actuel**.
- F1: remplacer attente `CONTRAINTES D'EXCLUSION FORMELLES` par `INTERDICTIONS ABSOLUES` (ou assertion moins brittle sur la présence du bloc contraintes) + ajuster les autres assertions de prompt au texte actuel.
- F2: aligner le statut attendu avec le contrat actuel (`proposed` si le code le conserve) OU confirmer le contrat voulu; ne pas changer sans décision.
- F3: aligner assertion answer (`WiFi` conservé, status `to_verify`) selon comportement actuel; vérifier si le "À préciser" était une intention métier.
- F4: tenir compte des 2 appels v8 (`setLlmCacheAsync` pour global/init) ou asserter l'absence du cache v7 `pcb:compile:v7:` uniquement.
- F5: `v5` -> `v7`.

Option B: modifier la route pour restaurer l'ancien contrat (v5/anciens textes/remplacement answer) — **risque de régression** sur les 10 tests v7/v8 passants et sur CDC/M2. Non recommandé sans arbitrage.

Point d'arbitrage requis avant code: pour F2/F3/F4, confirmer si le contrat actuel du code est le contrat voulu (surtout "answer interdite conservée vs remplacée par À préciser", et "cache v8 écrit même en needsReview"). F1/F5 sont des renommages de version/texte évidents.

## 7) Verdict

Diagnostic **VERT** (cause identifiée, preuves brutes complètes). Correction = lot test-alignment ciblé, après arbitrage F2/F3/F4. Aucune modification effectuée.
