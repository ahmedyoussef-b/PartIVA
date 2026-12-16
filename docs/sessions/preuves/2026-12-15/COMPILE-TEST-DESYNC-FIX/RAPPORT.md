# COMPILE-TEST-DESYNC-FIX

Date: 2026-12-16
Option: **A** (aligner les 5 tests stale sur contrat route v7/v8). `route.ts` **non modifié**.

## Changements (test uniquement)

Fichier: `src/app/api/pcb/requirements/compile/route.test.ts`

- **F1** (test "envoie un prompt...") : `CONTRAINTES D'EXCLUSION FORMELLES` -> `INTERDICTIONS ABSOLUES`; retrait assertions stale (`Propose une valeur techniquement cadrée`, `JSON COMPACT`, `- INTERDIT : Wi-Fi`) remplacées par assertions contrat actuel (`Wi-Fi`, `Réponds UNIQUEMENT en JSON valide`). Ajustement méta réponse: `meta.promptVersion/schemaVersion` (absent du contrat actuel) -> vérification `compiled` string + `answers` array.
- **F2** (normalise réponses): `status 'to_verify'` -> `status 'proposed'` (contrat route v7/v8).
- **F3** (interdiction réintroduite): `answer` attendu `À préciser` -> `WiFi` conservé + `status to_verify`; assertion cache ajustée: cache v8 delta/init écrit, cache v7 global non écrit.
- **F4** (conflits interdiction): `setCache` non appelé -> cache v8 delta/init attendu, cache v7 global non écrit (`!needsReview` gate conservé côté route).
- **F5** (cache hit): `pcb:compile:v5:` -> `pcb:compile:v7:` (+ meta mock v7).

## Preuves

### Test ciblé (brut)
Commande: `.\node_modules\.bin\vitest.cmd run src/app/api/pcb/requirements/compile/route.test.ts --reporter=verbose`
Sortie: `docs/sessions/preuves/2026-12-15/COMPILE-TEST-DESYNC-FIX/test-output.txt`

Résultat:
```
 Test Files  1 passed (1)
      Tests  15 passed (15)
```

### Non-régression PCB+API
Commande: `.\node_modules\.bin\vitest.cmd run src/lib/pcb src/app/api/pcb`
```
 Test Files  77 passed (77)
      Tests  757 passed (757)
```

### Typecheck
`npm run typecheck` => EXIT 0.

## Dettes / état
- `D-COMPILE-TEST-DESYNC` (Basse) -> **Résolu (2026-12-16)** (Option A).
- `ETAT_COURANT.md` mis à jour.

## Arbitrages appliqués (coordinateur)
- F1/F5: alignement version/texte route v7/v8.
- F2: statut `proposed` accepté (contrat actuel).
- F3: réponse interdite conservée + `to_verify` accepté (contrat actuel).
- F4: snapshots v8 delta/init écrits même sur chemin needsReview; gate v7 conservé (contrat actuel).

## Limites
- F1 contenait aussi une assertion méta stale (`meta.promptVersion/schemaVersion`) révélée après correction du premier échec; alignée sur contrat actuel (divulgé).
- Aucun changement `route.ts`. Si F2/F3/F4 sont jugés bugs métier, lot code séparé requis.

## Verdict
**VERT** — 15/15 PASS, 77/757 PASS non-régression, typecheck EXIT 0, dette close.