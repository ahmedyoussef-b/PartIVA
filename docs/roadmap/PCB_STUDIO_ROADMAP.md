# P12 - Feuille de route PCB Studio : du prototype à l'outil d'ingénierie

> **Mise a jour 2026-12-19 - voir ETAT_COURANT.md / PASSATION.md pour l'etat reel ; les statuts internes peuvent etre anterieurs. (Sync doc SYNC-DOC-2026-12-19)**


**Version :** 2.2 (précédente : 2.1)
**Date :** 2026-11-26
**Dernière mise à jour :** 2026-12-08
**Commit de référence :** `f1dac1a` (merge PR #218 - source unique de vérité pour l'affichage)
**Statut :** Roadmap mise à jour suite à l'audit croisé IA interne / IA externe. Phase 1 (topologie) complète. Phase 2-3 en cours. Phases 4-8 à venir.

> Note : cette roadmap intègre les résultats de l'audit BDD (P0-P6) et les innovations M1/M2 validées.
> Mise à jour v2.2 : analyse des outils externes (benchmark) pour inspirer les évolutions de M1, M2 et M3. Descriptions à confirmer avant décision produit.
---

## 1. Contexte et périmètre

La chaîne complète est désormais opérationnelle : **LLM → BDD → Placement intelligent → KiCad → Pistes & Zones** (PR #153 à #218). Le jalon actuel :

- Routage assisté partiel : pistes + zone GND, DRC non vert (140 violations sur la carte de test).
- Placement déterministe (force dirigée + recuit simulé) avec règles métier CDC.
- Affichage gated : « Lancer » → processus complet en arrière-plan → « Afficher les résultats ».
- Reset, reload KiCad, wizard guide pur, polling temps réel.

Cette roadmap vise à transformer le prototype en outil d'ingénierie industrielle, par phases incrémentales et testables.

**Principe directeur :** ne pas empiler de fonctionnalités tant que la topologie (netlist) n'est pas complète et corrigeable par l'ingénieur. Le LLM reste cantonné à la topologie logique ; le placement et le routage sont déterministes.

---

## 2. État de l'art (audit IA externe × codebase)

L'IA externe a proposé 10 nouveautés. L'IA interne les a confrontées au code réel. Synthèse :

| # | Nouveauté | Statut dans le code | Effort | Priorité |
|---|---|---|---|---|
| 1 | ERC KiCad | Partiel — pas de schéma généré | Élevé | Remplacer par validation interne |
| 2 | Placement séquentiel par blocs | Partiel — rôles mais pas de verrouillage strict | Moyen | **Haute** |
| 3 | Congestion multi-objectifs | Partiel — pairwise, pas de densité globale | Moyen | Moyenne |
| 4 | Orientation par flux de signal | Absent | Moyen | Moyenne |
| 5 | Découplage opposite side | Absent | Élevé | Basse (différer) |
| 6 | Freerouting v2.5+ copper pour | Partiel (v2.0.1 installé) | **Faible** | **Haute** |
| 7 | Score de routage | Absent | Faible-Moyen | Moyenne |
| 8 | Rip-up & reroute | Partiel (passes uniformes) | Faible-Moyen | Moyenne |
| 9 | DRC catégorisé | Absent | Moyen | Moyenne |
| 10 | DFM JLCPCB | Absent | Moyen | Basse (différer) |

---


## 2b. Mise à jour 2026-12-08 — Audit BDD & Innovations M1/M2

### Corrections immédiates (P0-P6)

| ID | Correction | Statut |
|---|---|---|
| P0 | Restauration des modules WIP (`log.ts`, `netlist-repair.ts`, `PurgeProjectsButton.tsx`) + complétion de `markdown.ts` (build débloqué). | Validé |
| P2-B | Alignement de la sync et de la config Prisma sur `prisma/dev.db`. | Validé |
| P3 | Migration du projet `cmxcgfelq...` de `desktop.db` vers `prisma/dev.db`. | Validé |
| P4 | Validation du sidecar release avec SQLite (`file:`). | Validé |
| P5 | Validation du runtime et de l'UI Tauri (projet visible, 6 exigences). | Validé |
| P6 | Correction de `maxTokens: 2048 → 4096` dans `compile/route.ts`. | Validé |

**Correction en attente (haute priorité) :**
- **C.1-C.5 — Prise en compte des modifications manuelles (answers) dans la compilation** : le compile envoie uniquement `projectName + description` (texte libre) et la clé cache v6 ignore les `answers` ; les modifications manuelles de champs (ex. quantité 100→10) ne sont pas vues par le LLM ni prises en compte par le cache. Correctifs requis : inclure `answers` dans le prompt/requête compile, inclure hash des answers dans la clé cache, définir la priorité “valeur utilisateur > proposition LLM”, aligner la projection structurée. *Statut : **implémenté (commit `9fee6ac`), E2E S1/S2/S3 en attente**.*

### Innovations M1 (CDC)

| ID | Innovation | Description | Statut |
|---|---|---|---|
| M1.1 | Bouclier Sémantique | Filtre actif des contraintes négatives (rejet des propositions LLM qui violent les interdictions client). | Priorité haute |
| M1.2 | Arbre de Décision | Extraction interactive par questions ciblées pour combler les champs "Non renseigné". | À planifier |
| M1.3 | Mémoire Client (RAG local) | Pré-remplissage automatique basé sur les projets similaires du client. | À planifier |
| M1.4 | Questions de Conformité | Gatekeeper avant validation des 7 blocs (score de conformité). | Priorité moyenne |
| M1.5 | Split-View (Texte vs Propositions) | Vue côte à côte avec surlignage des modifications manuelles (User Override). | En cours (partiel : merge C.1-C.6 livré, Split-View UI restant) |

### Innovations M2 (Compilation)

| ID | Innovation | Description | Statut |
|---|---|---|---|
| M2.1 | Digital Twin (Simulation Physique) | Moteur de simulation (SPICE-like) pour valider les valeurs calculées (ex. fréquence réelle). | À planifier |
| M2.2 | Cache Delta (Compilation Incrémentale) | Recompilation des blocs impactés uniquement (ex. Bloc 7 si quantité change). | Priorité haute |
| M2.3 | What-If (Analyse de Sensibilité) | Graphiques interactifs montrant l'impact d'une modification de valeur. | À planifier |
| M2.4 | Contradictions Croisées | Validation croisée entre blocs (ex. consommation vs alimentation). | Priorité moyenne |
| M2.5 | Design Rationale | Justification textuelle de chaque valeur (export PDF). | À planifier |

> **Cadrage 2026-12-11** : M2.3 = **cadrage approfondi requis, non planifié** (ex nihilo : pas de moteur, pas d'UI, pas de critères). B6 = **sous-ensemble de M2.3** (moteur générique vs application layout). Condition de déclenchement : besoin métier + décision UI + cadrage fonctionnel détaillé → `D-M2.3-WHATIF-SCOPE` (`DETTES.md`).

## 3. Roadmap détaillée

### 🎯 Étape 1 : Mise à jour Freerouting v2.6.0
*Objectif : Réduire drastiquement les violations DRC et activer les nouvelles fonctionnalités.*

- **1.1** Télécharger `freerouting-2.6.0.jar`, remplacer `tools/freerouting.jar`, vérifier la version.
- **1.2** Activer `-mp 20`, `-inc GND,VCC`, `-dr` (rip-up) dans l'appel CLI (`freerouting/route.ts`).
- **1.3** Parser le score de routage (0-1000) depuis le stdout et l'afficher dans le toast.
- **1.4** Test : re-router la carte test, cible réduction de 30% des violations.

### 🎯 Étape 2 : Placement séquentiel par blocs
*Objectif : Éliminer les placements aléatoires en imposant un ordre logique.*

- **2.1** Verrouiller les connecteurs sur les bords (passe préalable, immobiles pendant le recuit).
- **2.2** Placer les ICs principaux (mcu, regulator, serial, clock) dans une zone centrale, espacement 5 mm.
- **2.3** Attacher les passifs (capacitor, resistor) à leurs ICs parent via les nets, rayon 5 mm, pénalité forte si éloignés.
- **2.4** Placer les secondaires (LED, test points) dans les espaces libres.
- **2.5** Test : vérifier visuellement + métriques (longueur nets, respect contraintes de bord).

### 🎯 Étape 3 : Catégorisation DRC
*Objectif : Distinguer les violations de placement des violations de routage.*

- **3.1** Parser le rapport DRC JSON pour extraire chaque violation avec son type.
- **3.2** Classifier : placement (`courtyards_overlap`, `solder_mask_bridge`), routage (`clearance`, `unconnected_items`), fabrication (`silk_overlap`, `edge_clearance`).
- **3.3** Afficher dans l'interface : "Placement : X, Routage : Y, Fabrication : Z" + bouton "Voir les détails".
- **3.4** Test : lancer le DRC sur la carte test, vérifier la catégorisation.

### 🎯 Étape 4 : Densité de congestion globale
*Objectif : Éviter que les composants s'agglutinent et bloquent le routage.*

- **4.1** Diviser le plateau en grille (ex. 10×10 cellules), compter les composants par cellule.
- **4.2** Ajouter une pénalité de densité dans `calculateCost` si une cellule dépasse 3 composants.
- **4.3** Test : vérifier que les composants sont répartis sur toute la surface.

### 🎯 Étape 5 : Orientation par flux de signal
*Objectif : Aligner les composants pour minimiser les croisements de pistes.*

- **5.1** Calculer l'axe du signal principal pour chaque net critique (horloge, alimentation).
- **5.2** Aligner les composants sur cet axe (cristal face au MCU, dissipateur vers le bord).
- **5.3** Test : vérifier visuellement l'alignement.

### 🎯 Étape 6 : Validation interne (remplace ERC)
*Objectif : Vérifier la cohérence électrique sans schéma KiCad.*

- **6.1** Vérifier que tous les pins des nets appartiennent à des composants existants.
- **6.2** Vérifier que chaque IC a au moins une broche VCC et une broche GND.
- **6.3** Vérifier que l'horloge est connectée entre cristal et MCU, et la communication entre transceiver et connecteur.
- **6.4** Bloquer le placement si validation échoue, avec message clair.

### 🎯 Étape 7 : Score de routage et itération
*Objectif : Permettre à l'utilisateur de comparer plusieurs routages.*

- **7.1** Afficher le score Freerouting dans le récapitulatif final.
- **7.2** Bouton "Re-router avec score minimum" (seuil configurable).
- **7.3** Historique des routages avec graphique de progression.

### 🎯 Étape 8 : DFM JLCPCB (différée)
*Objectif : Vérifier que la carte est fabricable chez JLCPCB.*

- **8.1** Charger le profil JLCPCB (largeur min 0.1 mm, espacement min 0.1 mm, perçage min 0.3 mm).
- **8.2** Vérifier les règles DFM.
- **8.3** Export Gerber + BOM via `kicad-cli`.
- **8.4** Devis automatique (optionnel).

---

## 4. Résumé de la roadmap

| Étape | Effort | Impact | Priorité |
|---|---|---|---|
| 1. Freerouting v2.6 | Faible | Fort | **Immédiate** |
| 2. Placement séquentiel | Moyen | Fort | **Haute** |
| 3. DRC catégorisé | Faible | Moyen | **Haute** |
| 4. Congestion globale | Moyen | Moyen | Moyenne |
| 5. Orientation signal | Moyen | Moyen | Moyenne |
| 6. Validation interne | Moyen | Fort | Moyenne |
| 7. Score routage | Faible | Moyen | Basse |
| 8. DFM JLCPCB | Moyen | Fort | Différée |

---

## 5. Décision de départ

**Action suivante retenue : Étape 1 (Freerouting v2.6) puis Étape 2 (Placement séquentiel).** Ces deux étapes sont les plus rentables pour l'objectif "zéro erreur + pas d'emplacement aléatoire" avec un effort modéré.

---

## 6. Limites actuellement connues

- Routage partiel : DRC non vert (140 violations sur la carte de test).
- Grille : `optimizePlacement` arrondit encore à 0,1 mm alors que `computePlacement` utilise 2,54 mm (harmonisation non faite).
- Freerouting v2.0.1 installé ; v2.6.0 disponible.
- Le LLM reste cantonné à la topologie (ne pas demander de coordonnées).
- Ne pas introduire de ML/RL (trop lourd pour une app desktop).

---

*Roadmap mise à jour le 2026-11-26. Basée sur l'audit croisé IA interne (exploration complète de `src/lib/pcb/`, `src/app/api/pcb/`, 386 tests verts) et IA externe (10 nouveautés proposées).*


## 7. Outils Web & Inspirations (Benchmark)

**Objectif :** analyser les outils existants (concurrents ou open-source) pour s'inspirer de leurs fonctionnalités et accélérer l'évolution de PartIVA. Descriptions basées sur un benchmark rapide ; à confirmer avant décision produit.

### 7.1 Altium Requirements Portal / ValiAssistant (M1)
- **Description (à confirmer) :** gestion des exigences avec assistant IA et notion de "valis" (paramètres techniques).
- **Module :** M1.
- **Innovation à intégrer dans PartIVA :** créer des "valis" dans M1. Lier les exigences du CDC aux valeurs calculées en M2 (ex. quantité, tension) pour une traçabilité totale.

### 7.2 Requira / Tuleap (M1/M3)
- **Description (à confirmer) :** traçabilité complète avec "Suspect Links" (liens de suspicion).
- **Module :** M1/M3.
- **Innovation à intégrer dans PartIVA :** **Suspect Links**. Si l'utilisateur modifie la quantité (100 -> 10) dans le CDC, le système marque automatiquement les blocs impactés (Coût, Fabrication) comme "à revérifier", au lieu de laisser passer la modification sans contrôle.

### 7.3 smart-req (M1)
- **Description (à confirmer) :** extraction des exigences d'un PDF avec "Quality Gates" (norme IEEE 29148).
- **Module :** M1.
- **Innovation à intégrer dans PartIVA :** **Quality Gates**. Avant de valider les 7 blocs, le CDC passe des portes de qualité strictes (ex. "La quantité est-elle renseignée ?", "La contrainte <MCU> est-elle respectée ?").

### 7.4 CircuitAgent (M2)
- **Description (à confirmer) :** approche où le LLM sélectionne des "blocs de circuit" pré-audités et unit-testés, au lieu de générer des valeurs libres.
- **Module :** M2.
- **Innovation à intégrer dans PartIVA :** **Bibliothèque de blocs pré-audités**. Contraindre le LLM à choisir des sous-circuits validés (ex. "NE555 astable 1Hz") au lieu de générer des valeurs libres. Le calcul devient déterministe et fiable.

### 7.5 Flux.ai / Celus / CircuitMind (M2)
- **Description (à confirmer) :** transformation des exigences en schéma avec sélection de composants en temps réel (stock, prix).
- **Module :** M2.
- **Innovation à intégrer dans PartIVA :** **Sourcing temps réel**. Vérifier le stock et le prix du composant proposé (via LCSC, Mouser) avant de l'afficher. Rendre les propositions de M2 "commandables" immédiatement.

### 7.6 Quilter / Cadence Allegro X AI (M3)
- **Description (à confirmer) :** autorouteurs basés sur la physique et l'IA, générant plusieurs candidats de placement/routage.
- **Module :** M3.
- **Innovation à intégrer dans PartIVA :** **Génération de candidats multiples**. Générer 3 variantes de routage (ex. optimisé coût, optimisé encombrement, optimisé signal) et laisser l'utilisateur choisir.

### 7.7 kicad-evaltor (M3)
- **Description (à confirmer) :** bibliothèque de validation de designs KiCad (tests unitaires du design).
- **Module :** M3.
- **Innovation à intégrer dans PartIVA :** **Tests unitaires du design**. Valider automatiquement que le design généré respecte les contraintes (tension de régulateur, paires différentielles).

### 7.8 Tableau de synthèse — Pistes à explorer

| Outil | Module | Innovation à intégrer | Priorité (Haute/Moyenne/Basse) | Effort estimé |
|---|---|---|---|---|
| Requira / Tuleap | M1/M3 | Suspect Links : marquer les blocs impactés "à revérifier" après modification CDC (ex. quantité 100->10) | Haute | Moyen |
| CircuitAgent | M2 | Bibliothèque de blocs pré-audités (sous-circuits validés, calcul déterministe) | Haute | Élevé |
| Altium Requirements Portal / ValiAssistant | M1 | "Valis" : lier exigences CDC aux valeurs calculées M2 (traçabilité) | Moyenne | Moyen |
| smart-req | M1 | Quality Gates avant validation des 7 blocs (règles/IEEE 29148 à confirmer) | Moyenne | Moyen |
| Flux.ai / Celus / CircuitMind | M2 | Sourcing temps réel (stock/prix LCSC/Mouser avant affichage) | Moyenne | Moyen |
| Quilter / Cadence Allegro X AI | M3 | Génération de 3 candidats de routage (coût/encombrement/signal) | Basse | Élevé |
| kicad-evaltor | M3 | Tests unitaires du design KiCad (contraintes électriques/physiques) | Moyenne | Moyen |

*Descriptions basées sur un benchmark rapide ; à confirmer avant décision produit.*

## 2c. Mise à jour 2026-12-09 — PCB Layout : état des lieux + 10 innovations

### État des lieux (factuel)

- **Fonctionnel** : éditeur 2D (`PcbCanvas`), vue 3D (`Pcb3DViewer`), toolbar branchée, providers (`PcbEditorProvider`, `PcbLiveStateProvider`, `ActionProgressProvider`), wizard 5 étapes (CDC → Sourcing → Placement → Routage → Vérifications), panneaux (Sourcing, Placement, Revue, Compliance, Export, Proposals, Capitalisation).
- **Chaîne amont** : CDC1 → M1 (compile) → CDC2 (7 blocs) → S2 (DESIGN1) → S3 (GERBER1), avec gate CDC, split-view, override, contradictions, suspect links, cache delta.
- **Artefacts générés** : `DESIGN1.json`, `GERBER1.json`, `data/pcb-boards/{pid}/{pid}.kicad_pcb`, BOM, ZIP Gerber.
- **Maillon manquant (confirmé)** : `project.kicadFilePath = null` pour le projet test ; board DESIGN1 existant mais **non propagé** ; route `board/render/route.ts` sans fallback → layout vide (0 composants).
- **Dettes structurelles** : pas de boucle de retour layout → CDC, pas de versioning board, pas de validation croisée board ↔ DESIGN1, aucun test E2E sur l’éditeur.

### Bloc A — Brancher et fiabiliser le flux board (priorité immédiate)

| ID | Innovation | Effort | Impact | Statut |
|---|---|---|---|---|
| A1 | **Fallback board DESIGN1 dans `board/render/route.ts`** : si `kicadFilePath` null/absent, résoudre `data/pcb-boards/{pid}/{pid}.kicad_pcb` et l’afficher. | Faible | Élevé | **Implémenté (Prompt 1)** |
| A2 | **Propagation `design.kicadPcbPath` → `project.kicadFilePath`** à la génération DESIGN1 (cohérence de données, futurs projets). | Faible | Élevé | À planifier |
| A3 | **Diagnostic explicite du board vide** : afficher la cause (chemin null / fichier absent / parse error) + bouton « Régénérer le board depuis DESIGN1 ». | Faible | Moyen-élevé | À planifier |

### Bloc B — Boucle de retour layout → CDC (fiabilisation)

| ID | Innovation | Effort | Impact | Statut |
|---|---|---|---|---|
| B4 | **Layout Snapshot** : capturer l’état du board (composants, nets, placement) à chaque sauvegarde, horodaté, pour tracer/comparer/revenir. | Moyen | Élevé | À planifier |
| B5 | **Validation croisée board ↔ DESIGN1** : comparer composants/nets du board avec `DESIGN1.json`, signaler les écarts (`composant manquant`, `net différent`). | Moyen | Élevé | **Implémenté** (`af0da30`) |
| B6 | **What-If layout** (lien M2.3) : simuler l’impact d’une modification de valeur (ex. quantité 100→10) sur coût, surface, nombre de couches. | Moyen-élevé | Élevé | **Bloqué — dépend de M2.3 (cadrage approfondi requis, `D-M2.3-WHATIF-SCOPE`)** |

### Bloc C — Fiabiliser l’éditeur (dette technique)

| ID | Innovation | Effort | Impact | Statut |
|---|---|---|---|---|
| C7 | **Versioning board** : stocker versions successives (hash + timestamp + auteur), diff simple (composants/nets). | Moyen-élevé | Moyen-élevé | À planifier |
| C8 | **Tests E2E éditeur (smoke)** : charger board (mock), afficher composants/nets, boutons principaux (Pan, Nets, 3D) réagissent. | Moyen | Moyen | À planifier |
| C9 | **Indicateurs de santé board** : badges (`Board chargé` / `vide` / `DESIGN1 désynchronisé` / `DRC : X erreurs` / `Routage : ok/pending`). | Faible-moyen | Moyen | À planifier |

> **Cadrage 2026-12-11** : C7 = **cadrage fonctionnel requis, non planifié** (modèle `PcbVersion` orphelin — aucun writer, aucune route, aucune UI ; relation avec `PcbCheckpoint` à trancher) → `D-C7-VERSIONING-SCOPE`. C9 = **consolidation requise, non planifiée** (déjà largement implémenté : `/health`, `BoardHealthBadges`, DRC, validation croisée ; manque DFM, score global, emplacement) → `D-C9-HEALTH-CONSOLIDATION`.

### Bloc D — Expérience utilisateur (friction)

| ID | Innovation | Effort | Impact | Statut |
|---|---|---|---|---|
| D10 | **Assistant guidé « du CDC au Gerber »** : barre de progression unifiée (CDC → Compilation → Conception → Pose/Routage → Gerber) avec état et bouton « Continuer ». | Moyen | Élevé | **Implémenté** (`d46bbd9`) |

### Bloc E — Workflow layout PCB (organisation de la page `/admin/pcb/[projectId]`)

| ID | Innovation | Effort | Impact | Statut | Dépend de |
|---|---|---|---|---|---|
| E1 | **Barre de progression unifiée — composition** : afficher **côte à côte** les deux systèmes existants — (1) « Conception » (`wizard-state` : `analyze → components → nets → place → route → review`, 6 étapes, cliquable) et (2) « Livrables » (`pipeline-steps` : `cdc → compile → design → fab → gerber`, 5 étapes, calculées serveur). **Aucune fusion** (Option C retenue : pas de bijection entre les deux systèmes). Clarifier les libellés. Réutiliser `PcbWizard` + `PcbPipelineStepper` sans duplication. | Faible-moyen | Élevé | À planifier | — |
| E2 | **Panneau contextuel « Next Action »** — décomposé en 2 lots : (1) **E2.1** toggle « Guidé / Expert » dans `PcbWorkflowBar` — **implémenté** (`3d38dcf`, persisté localStorage, `onModeChange` exposé) ; (2) **E2.2** filtrer les cartes de la colonne de droite par `nextActionId` — **refonte structurelle** : contexte client `PcbWorkflowModeProvider`, wrapper, mapping `nextActionId` → 10 cartes, cartes de support toujours visibles. **Non planifié** (session fraîche, arbitrage mapping requis). | Faible (E2.1 ✅) / Moyen-élevé (E2.2) | Élevé | E2.1 ✅ `3d38dcf` / E2.2 à planifier | E1 ✅ (E2.2 : E2.1 ✅) |
| E3 | **Validation individuelle des composants + statut visuel canvas** — décomposé en 3 lots : (1) **E3.1** boutons « Valider »/« Rejeter » dans `ComponentSourcingPanel` (POST `status`), (2) **E3.2** enrichir `boardData` (`/api/pcb/board/render`) avec `status` par composant, (3) **E3.3** coloration canvas selon `status` (vert/jaune/rouge) + clic → fiche composant. | Faible-moyen | Élevé | E3.1 ✅ `143daa7` · E3.2 ✅ `e0ca314` · E3.3 ✅ `eea6631` | E1 |
| E4 | **Badge stock par composant** — décomposé en 2 lots : (1) **E4.1 canvas** : `board/render` expose `stock` (via `catalogId` → `ComponentPrice` ou `sourcingCache`), `PcbCanvas` dessine un indicateur vert/rouge. (2) **E4.2 panneau** : badge « En stock »/« Hors stock » dans `ComponentSourcingPanel` — **nécessite d'enrichir `source-components`** (contrat hors périmètre E4.1) ou un fetch dédié. **Reporté**, condition de déclenchement : besoin métier documenté ou après E5. | Faible (E4.1) / Moyen (E4.2) | Moyen-élevé | E4.1 ✅ `5720ff1` / E4.2 reporté | E3 ✅ (E4.2 : E5) |
| E5 | **Substitution de composants** : modale « Substituer » avec alternatives (même type, prix, stock, compatibilité), mise à jour `PcbComponent` + prix. | Moyen | Élevé | À planifier | E3, E4 |
| E6 | **Coût cumulé temps réel** : recalcul `price-total.ts` à chaque validation/substitution, affichage dans le header avec delta (`+1,20 €`), distinction BOM vs fabrication `estimateJlcpcbQuote`. | Faible-moyen | Élevé | **0a livré** (`05380d9`) / 0b à faire | E3 |
| E7 | **Déblocage conditionnel des Netlists** : `NetlistEditorModal` / `BoardDesignComparisonPanel` grisés tant que tous les composants ne sont pas validés, message « X composants restants », déblocage auto. | Faible | Élevé | À planifier | E3, E2 |
| E8 | **Toggle « Guidé » / « Expert »** : bascule dans le header, état persisté (localStorage), mode Guidé = panneau contextuel (E2), mode Expert = tous les panneaux (comportement actuel). | Faible-moyen | Moyen-élevé | À planifier | E1, E2 |
| E9 | **Journal des actions (undo/redo)** : panneau « Historique » repliable, liste des validations/substitutions/déplacements, bouton « Annuler » (rollback checkpoint), capture auto via `createCheckpoint` (B4.2). | Moyen | Moyen-élevé | À planifier | B4.2 ✅, E3 |
| E10 | **Score de complétude « Prêt pour le routage »** : badge 0-100 % (composants validés, netlists validées, stock dispo, DRC/DFM), clic → détail des manques. | Faible-moyen | Élevé | À planifier | E3, E5, E7 |

**Séquençage des lots (par dépendances)**

- **Phase 1 — Fondations (2 lots, effort faible)** : (1) **E1** barre de progression ; (2) **E4** badge stock *(parallélisable avec E3)*.
- **Phase 2 — Validation guidée (2 lots, effort moyen)** : (3) **E3** validation individuelle + statut canvas ; (4) **E2** panneau contextuel.
- **Phase 3 — Boucle de validation complète (3 lots)** : (5) **E5** substitution *(E3,E4)* ; (6) **E6** coût cumulé *(E3)* ; (7) **E7** netlists conditionnelles *(E3,E2)*.
- **Phase 4 — Confort et mesure (3 lots)** : (8) **E8** toggle *(E1,E2)* ; (9) **E9** historique *(B4.2 ✅, E3)* ; (10) **E10** score de complétude *(E3,E5,E7)*.

> **Cadrage 2026-12-11** : Les 10 innovations du Bloc E réutilisent l'existant (`wizard-state.nextActionId`, `PcbComponent.status`, `ComponentPrice.stock`, `sourcing-engine`, `price-total.ts`, `PcbCheckpoint` B4.1/B4.2, `board-design-diff.ts`, `drc.ts`). **Aucune duplication** de système de progression. Chaque lot est livrable indépendamment, avec cadrage lecture seule avant code (leçon `(bq)`). Les ambiguïtés à trancher avant E6 : BOM vs fabrication (`price-total.ts` vs `estimateJlcpcbQuote`) ; avant E9 : charge runtime du polling `wizard-state` (3 s).

### Priorisation recommandée

1. **Livré** : A1, B4.1, B4.2, B5, D10.
2. **Immédiat — Bloc E, Phase 1** : E1 (barre de progression), E4 (badge stock).
3. **Ensuite — Bloc E, Phase 2** : E3 (validation composants), E2 (panneau contextuel).
4. **Puis — Bloc E, Phase 3** : E5 (substitution), E6 (coût cumulé), E7 (netlists conditionnelles).
5. **Plus tard — Bloc E, Phase 4** : E8 (toggle), E9 (historique), E10 (score).
6. **En attente de besoin métier** : B6 (bloqué M2.3), C7 (cadrage requis), C9 (consolidation), B4.3 (optionnel).

> **État 2026-12-11** : A1, B4.1, B4.2, B5 (`af0da30`) et D10 (`d46bbd9`) sont **livrés**. C7 et C9 sont **non planifiés** (conditions de déclenchement documentées : `D-C7-VERSIONING-SCOPE`, `D-C9-HEALTH-CONSOLIDATION`). B6 est **bloqué M2.3** (non planifié, `D-M2.3-WHATIF-SCOPE`). **Aucun chantier actionnable immédiatement** — la roadmap est en attente de besoins métier documentés.

> **Cadrage 2026-12-11** : B4 découpé en 3 lots — **B4.1** (snapshot manuel DB-only) **déjà fait** ; **B4.2** (capture auto sur `board/reset`, libellé `auto-reset-<ISO>`, rétention 10) **implémenté** (`c4d0c49`, 16/16 tests) ; **B4.3** (snapshot fichier KiCad + checksum) → `D-B4-KICAD-SNAPSHOT` (**optionnel, non planifié** — condition de déclenchement : besoin métier documenté). Ne pas traiter B4 comme un chantier unique. Voir `DETTES.md`.
Aucune autre modification du fichier. Pas de reformatage des sections existantes.
