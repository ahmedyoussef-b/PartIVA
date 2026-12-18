# MGF Phase E.3 - Spec lecture (read-only)

Date: 2026-12-16
Sources: `docs/roadmap/ROADMAP_EVOLUTION.md` (lignes 701-721, 827-835), `docs/etat/ETAT_COURANT.md:23`.

## Extrait brut (ROADMAP_EVOLUTION.md:703-713)

703: ### Phase E - Règles d'art avancées MGF (20 innovations, 3 vagues)
705: Décision `(do)` : la Phase E complète le Chantier 6 avec les 20 innovations (10 initiales + 10 nouvelles), organisées en 3 vagues. Priorité E.1 (règles électriques critiques).
709: | **E.1 - Règles électriques critiques** | #1, #2, #3 (dérivées), #12 | Distance broche-à-broche (table d'offsets statique)... ordre électrique U1->C2->R1->R2->C1->R3->D1->J1 | Faible | Axe 2 (clos) | à venir |
710: | **E.2 - Règles d'assemblage** | #4, #13, #14, #15, #16, #17, #19 | Courtyard IPC-7351 (Level B 0,25 mm), clearance de bord (125/25/10 mil), orientation cohérente (0/90/180°), THT perpendiculaire, tombstoning (pads symétriques), via-in-pad interdit | Moyen | E.1 | ✅ clos code+tests+preuve script (runtime UI non prouvé, C3 non vérifiable) |
711: | **E.3 - Règles de qualité** | #5, #6, #7, #8, #9, #10, #11, #18, #20 | Regroupement fonctionnel (blocs analogique/numérique ; prérequis `D-MGF-DECOUPLING-DISTANCE` C2-U1 21.63mm>5mm à traiter en E.3-a/E.2), séparation thermique, fiduciaux globaux/locaux, routabilité HPWL affinée, cache MGF, feedback loop | Moyen | E.2 | à venir |
713: Réconciliation: #4 absorbé par E.2 ; #6 (cache), #9 (routabilité) et #10 (feedback) par E.3. File FIFO et fantôme drag restent différés.

## Collision de nommage (constat)
Le dépôt utilise aussi `E.3-a/k/m/h/l/n/f/p/q/r/i/j/u-bis/u/t/s` pour les LOTS NET Intelligence Engine (ROADMAP:827-835). Ce sont des sous-items NET, distincts de la "Phase E.3 - Règles de qualité" MGF (ligne 711). Ne pas confondre.

## Périmètre MGF E.3 confirmé (spec roadmap)

- **Vague:** E.3 - Règles de qualité (dépend de E.2).
- **Innovations:** #5, #6, #7, #8, #9, #10, #11, #18, #20.
- **Items (7 domaines nommés dans la ligne):**
  1. Regroupement fonctionnel (blocs analogique/numérique) — lié à `D-MGF-DECOUPLING-DISTANCE` C2-U1 21.63mm>5mm (à traiter en E.3-a/E.2)
  2. Séparation thermique
  3. Fiduciaux globaux/locaux
  4. Routabilité HPWL affinée (#9)
  5. Cache MGF (#6)
  6. Feedback loop (#10)
  7. (innovations #5,#7,#8,#11,#18,#20 non détaillées textuellement dans la ligne 711 — seulement listées par numéro)

## Liens dettes/prérequis
- `D-MGF-DECOUPLING-DISTANCE` (Moyenne, active) — C2 à 21.63 mm de U1 (>5mm). ROADMAP:711 indique "à traiter en E.3-a/E.2"; ETAT_COURANT:23 indique "à traiter en E.2/E.3". Pas clôturée.

## Axes 6-10 (v8.40, mention conversation) — statut spec
Aucun "Axe 6..10" trouvé dans `docs/roadmap/ROADMAP_EVOLUTION.md` par recherche (`Axe 6|Axe 7|Axe 8|Axe 9|Axe 10|ragHits persistes`). Ces axes (ragHits persistés run initial, bouton Valider emplacement réactivé, itération 0 persistée, badge mode dégradé, réétalonnage proxy congestion) ne sont pas décrits dans la section Phase E roadmap; ils semblent relever d'un autre backlog (v8.40/UX MGF) et non de E.3.

## Non spécifié (gaps à arbitrer avant prompt code E.3)

- Mapping précis #5,#7,#8,#11,#18,#20 -> fonctionnalités concrètes (la ligne 711 ne détaille que 6 domaines).
- Découpage sous-lots (E.3-a/b/...) ou lot unique (attention collision nommage avec NET E.3-*).
- Fichiers/fonctions cibles.
- Critères de preuve/runtime/tests.
- Dettes à créer/fermer (hors D-MGF-DECOUPLING-DISTANCE).
- Commit attendu.
- Comment traiter D-MGF-DECOUPLING-DISTANCE (E.3-a/E.2): règle placement? contrainte? ajustement manuel assisté?

## Conclusion (factuelle)
Spec MGF E.3 existe mais est compacte et partiellement ambiguë (numéros d'innovations non tous explicités; collision de nommage avec NET E.3). Périmètre explicite: regroupement fonctionnel, séparation thermique, fiduciaux globaux/locaux, routabilité HPWL affinée, cache MGF, feedback loop. Arbitrage requis avant implémentation.