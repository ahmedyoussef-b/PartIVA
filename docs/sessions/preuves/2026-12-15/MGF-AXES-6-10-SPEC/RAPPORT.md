# MGF Axes 6-10 - Spec lecture (read-only)

Date: 2026-12-16
Recherche: Select-String sur roadmap/ETAT_COURANT/DECISIONS/DETTES pour `ragHits|Valider emplacement|itération 0|badge dégradé|congestion|axe 6..10|Axes 6-10`.

## Résultats (extraits bruts)

### ROADMAP_EVOLUTION.md
- 460: recuit simulé / congestion de routage (contexte général).
- 624: **A.1** `workflow-steps.tsx` : "Valider emplacement" -> `place-optimize`. Compteur `#n/10` dérivé de l'index persisté (plus de localStorage seul). (Phase A, statut/chantier différent)
- 640: **C.3** #9 (routabilité) Proxy de routage (Manhattan) avant acceptation ; rejeter si congestion > 80 %.
- 782/791/800: `ragHitsCount` apparaît dans CDC-5/6/7 (contexte CDC, pas MGF placement).

### ETAT_COURANT.md
- 25: mention "Prochaine étape MGF: backlog axes 6-10 v8.40 (ragHits persistés, Valider emplacement, itération 0, badge dégradé, proxy congestion) - lot séparé; validation UI C3 manuelle reste ouverte." (note ajoutée MGF-E3-a, pas une spec).
- 539/541/543/843/1138: références congestion (sessions historiques).

### DECISIONS.md
- 937: "Valider emplacement" produit une proposition par clic, persistée et indexée (pas 10 variantes d'un coup).
- 1007: estimation par HPWL réparti sur grille 10x10, capacité 10mm/cellule, rejet 422 si congestion > 0.8.

### DETTES.md
- 1183: D-UI-MGF-NON-TESTE (E2E UI carte Valider emplacement non cliqué).
- 1320: parcours P0/P2.6 non exécuté (Valider emplacement / Générer les nets).
- 1355: D-UI-PLACEMENT-CARD-NONDETERMINISTE.

## Confirmation

- **Aucune spec formelle "Axes 6-10"** trouvée dans roadmap/etat/decisions/dettes.
- Les 5 items cités en conversation/v8.40 existent seulement comme note de backlog (ETAT_COURANT:25) — **pas de fichiers cibles, pas de fonctions, pas de critères de preuve, pas de commit, pas de dettes dédiées**.
- Éléments partiellement reliés existants:
  - "Valider emplacement" / `place-optimize` / compteur `#n/10` (ROADMAP:624, DECISIONS:937) — mais pas "réactivé" spécifié.
  - Routabilité/congestion/HPWL (ROADMAP:640, DECISIONS:1007, placement-verify.ts) — déjà partiellement implémenté; "réétalonnage proxy congestion" non spécifié.
  - `ragHitsCount` existe côté CDC, pas côté MGF placement run initial.
  - "itération 0 persistée" / "badge dégradé" — aucune occurrence de spec.

## Conclusion (factuelle)
Spec absente. Les axes 6-10 sont un backlog verbal (note ETAT) non formalisé. Avant tout prompt code: définir un périmètre minimal validé (par axe: objectif, fichier/fonction, test, preuve, dette) ou créer une spec dédiée en doc. Sinon risque d'invention (charte §9).