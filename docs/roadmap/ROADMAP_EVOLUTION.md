# ROADMAP D'ÉVOLUTION — PartIVA

> **Mise a jour 2026-12-19 - voir ETAT_COURANT.md / PASSATION.md pour l'etat reel ; les statuts internes peuvent etre anterieurs. (Sync doc SYNC-DOC-2026-12-19)**


**Type :** Feuille de route stratégique (4 chantiers)
**Version :** 1.0
**Date :** 2026-12-03
**Statut :** Validé par le coordinateur
**Portée :** Les 4 étapes du flux PCB : CDC → Compilation → Conception → Pose/Routage

## 1. Cartographie des 4 chantiers

1. **CDC (Cahier des Charges)** : point d'entrée, description du besoin. Entrée : `CDC1` (texte libre). Sortie : `CDC2` (cahier des charges structuré).
2. **Compilation en propos technique** : traduction du besoin en spécifications semi-techniques. Entrée : `CDC2`. Sortie : `SPEC1` (spécification technique semi-structurée).
3. **Conception** : structuration en exigences formelles (PcbRequirement, PcbComponent, PcbNet). Entrée : `SPEC1`. Sortie : `DESIGN1` (design complet).
4. **Pose de composants et routage** : matérialisation physique. Entrée : `DESIGN1`. Sortie : `GERBER1` (fichiers de fabrication).

## 2. Schéma de flux

`CDC1 → [IA + Module 1] → CDC2 → [IA + Module 2] → SPEC1 → [IA + Module 3] → DESIGN1 → [IA + Module 4] → GERBER1`

Chaque module est autonome et interchangeable. L'IA est présente aux 4 étapes, mais son rôle change (compréhension, traduction, génération, optimisation).

## 3. Objectifs de maturité par chantier

### Chantier 1 — CDC (objectif : CDC Intelligent, Guidé et Éditable)

#### État actuel
Champ texte libre (CDC1), compilation IA basique (CDC2 partiel, non éditable).

#### Architecture cible : Module 1 à 3 niveaux

Le Module 1 n'est pas un simple formulaire. C'est un système à 3 couches qui transforme CDC1 en CDC2 éditable.

**Niveau 1 — Moteur de Règles (Fondation Déterministe)**
- Ensemble de règles "si... alors..." codées en dur, basées sur les règles d'art de l'électronique et de l'automatisme.
- Exemples : une LED nécessite une résistance de limitation ; un NE555 en astable a un rapport cyclique dépendant de R1, R2, C ; une alimentation 5V DC nécessite un condensateur de découplage.
- Rôle : garantir la cohérence minimale, ne pas laisser passer les erreurs grossières.
- Limite : rigide, ne gère que ce qui est codé.

**Niveau 2 — Système Intelligent (Couche Adaptative)**
- S'appuie sur une base de connaissances large (corpus de schémas, datasheets, projets similaires).
- Apprend des corrections de l'utilisateur (feedback loop).
- Propose des options par similarité (comparaison avec des CDC historiques).
- Rôle : souplesse, adaptation aux cas inédits.
- Limite : plus lent, dépend de la qualité du corpus.

**Niveau 3 — Système Créatif (Couche d'Innovation)**
- Génère des solutions nouvelles en combinant les connaissances des niveaux 1 et 2.
- Optimise multi-critères (coût, taille, consommation, fiabilité).
- Détecte des opportunités d'amélioration non exprimées par l'utilisateur.
- Rôle : innovation, optimisation.
- Limite : imprévisible, doit être encadré par les niveaux 1 et 2.

#### Les 4 types de points (sortie du Module 1)

À partir de CDC1, le Module 1 produit 4 catégories de points :

1. **Points clairs** : ce qui est explicitement exprimé dans CDC1. → À valider par l'utilisateur.
2. **Points flous** : ce qui est ambigu (ex: "1Hz" sans rapport cyclique). → Proposer des options techniques.
3. **Points absents** : ce qui manque (ex: température non renseignée). → Proposer des options cohérentes.
4. **Points contradictoires** : ce qui est incohérent (ex: LED 5V sur alimentation 3.3V). → Proposer une correction.

#### Sortie : CDC2 éditable

CDC2 est un cahier des charges structuré, éditable par l'utilisateur. Chaque point (clair, flou, absent, contradictoire) est identifié avec sa proposition (règle, connaissance, création). L'utilisateur accepte, refuse ou modifie. Chaque correction alimente le Niveau 2 (apprentissage).

#### Critères d'acceptation
- CDC2 est éditable par l'utilisateur.
- Chaque point est identifié (clair/flou/absent/contradictoire).
- Chaque proposition est traçable (niveau 1, 2 ou 3).
- Les corrections de l'utilisateur alimentent la base de connaissances.

### Chantier 2 (Compilation) : Traducteur Expert (valeurs de composants calculées, document technique structuré, boucle de review).
### Chantier 3 (Conception) : Studio Modulaire (7 blocs découplés, contraintes de fabrication intégrées, simulation first-pass).
### Chantier 4 (Pose/Routage) : Atelier de Fabrication (routage natif, DRC/ERC dans le studio, exports automatiques, traçabilité complète).

## 4. Principes transversaux

Voir `docs/gouvernance/REGLES_OR.md`.

## Architecture RAG locale (2026-12-03)

### Principe
La BDD vectorielle est locale (sur le poste Tauri), découplée de la BDD relationnelle Neon (qui reste la BDD web). Le RAG local garantit la latence, la confidentialité et la disponibilité hors-ligne.

### Technologie
Fichiers JSON + embedding local-hash (`src/lib/rag/vector.ts` L.32-50, L.75-93). Index `vector/rag_cdc.index.json` et `vector/rag_spec.index.json`. Pas de SQLite-vec ni LanceDB.

### Arborescence sémantique
Les documents sont organisés selon une arborescence dont les noms de fichiers et de dossiers portent le contexte :

RAG/
  Datasheets/
    <Fabricant>/
      <Composant>/
        <Application>/
          <Fichier>.md (ou .pdf)
  CDC_References/
    <Fonction>/ (ex: Alimentation_5V, Redresseur, Oscillateur)
      <Nom_Projet>/
        <Fichier>.kicad_sch
        <Fichier>.md (contexte)
  Application_Notes/
    <Fabricant>/
      <Reference>/
        <Fichier>.md
  Standards/
    <Organisme>/ (ex: IPC, IEC)
      <Standard>/
        <Fichier>.md

Chaque chunk vectorisé porte des métadonnées : `document_type`, `function`, `component`, `context`, `path`. Le retrieval filtre par métadonnées avant la recherche vectorielle.

### Sources web identifiées (10)
1. Octopart (moteur de recherche de composants)
2. DigiKey (distributeur majeur)
3. Texas Instruments — Application Notes
4. IPC Store — Standards PCB
5. CircuitSnips (bibliothèque de sous-circuits KiCad)
6. JLCPCB-KiCad-Library (bibliothèque de composants KiCad)
7. Mouser — Library Loader (SamacSys)
8. Archive Team — IC Datasheets
9. FireFish (Zenodo) — Exemple de projet open-hardware complet
10. KiCad Documentation officielle

### Sources prioritaires (3)
1. JLCPCB-KiCad-Library : 50 composants de base avec symboles, empreintes, datasheets liées, prix.
2. CircuitSnips : sous-circuits KiCad prêts à l'emploi, classés par fonction (régulateur, protection, oscillateur, etc.).
3. TI Application Notes : règles d'art explicites, citables, pour le Niveau 1 (Moteur de Règles).

### Lien avec la pyramide à 3 niveaux
- Niveau 1 (Règles) : enrichi par les documents structurés (datasheets, application notes). Chaque règle peut citer sa source.
- Niveau 2 (Intelligent) : apprentissage par similarité via l'arborescence des CDC. Les corrections de l'utilisateur alimentent la base.
- Niveau 3 (Créatif) : propositions créatives ancrées dans un CDC existant ou une application note, avec citation.

## Boucle de validation du Module 1 (2026-12-03)

### Principe
Le Module 1 n'est pas un simple analyseur linéaire. C'est un validateur itératif. Chaque validation de l'utilisateur déclenche une nouvelle passe du Module 1, jusqu'à ce qu'un verdict VERT soit rendu. La boucle ne s'arrête que sur un verdict VERT.

### Flux
[CDC1] → Module 1 (Passe 1 : Interprétation) → CDC2 préliminaire
       ↓
[Utilisateur — Édition] → Modifie, corrige, valide les propositions
       ↓
[Utilisateur clique "Vérifier"] → Module 1 (Passe 2 : Verdict)
       ↓
[Verdict ROUGE] → Retour à l'édition
[Verdict VERT] → CDC2 rédigé (texte final) → Module 2

### Contenu du verdict (Passe 2)
- Statut global : VERT (validé) ou ROUGE (à corriger).
- Liste des points bloquants (critères obligatoires non satisfaits).
- Liste des points d'attention (critères contextuels, optimisations).
- Propositions de correction (Niveau 1, 2 ou 3).
- Historique des modifications depuis la dernière passe.

### Interface de vérification
Les critères sont présentés sous forme de liste rétractable de propositions à sélectionner. Chaque critère est :
- Replié par défaut (titre visible).
- Déplié au clic (options à sélectionner).
- Typé : obligatoire (Niveau 1), contextuel (Niveau 2), optionnel (Niveau 3).

L'utilisateur sélectionne les options, le système vérifie la cohérence, et le verdict est agrégé à partir des sélections.

### Rédaction de CDC2 (après verdict VERT)
CDC2 n'est plus un ensemble de champs. C'est un texte technique rédigé par PartIVA (via l'IA du Module 1), structuré en 7 sections (Contexte, Fonctionnel, Électronique, Mécanique, Fabrication, Qualité, Coût), avec :
- Les sélections de l'utilisateur explicitées.
- Les règles d'art appliquées (Niveau 1).
- Les sources citées (Niveau 2 via RAG local).
- Les optimisations proposées (Niveau 3).

CDC2 est stocké en base (texte + sélections + sources + horodatage).

## Innovations pour la coordination Modules 1-2 (2026-12-03)

Les 8 innovations suivantes perfectionnent le passage, la coordination et les performances entre les Modules 1 (CDC) et 2 (Compilation).

### Innovation 1 — Contexte Partagé (ProjectContext)
Objet stocké en base, partagé entre les deux modules. Contient :
- Les alternatives refusées (ex: NE555 DIP-8 refusé, SOIC-8 préféré).
- Les critères validés avec réserves.
- Les optimisations refusées.
- Les points d'attention identifiés.
- Le Module 2 le lit avant ses calculs. Le Module 1 le met à jour à chaque Passe 2.

### Innovation 2 — Cache de Calcul (CalculationCache)
Cache partagé qui stocke les résultats des calculs déjà effectués. Si le Module 1 a calculé une valeur (ex: R_LED=220Ω), le Module 2 la réutilise. Si une valeur change, le cache est invalidé et les calculs sont refaits.

### Innovation 3 — Négociation M1-M2
Mécanisme de négociation entre les deux modules. Si le Module 2 détecte qu'une spécification est irréaliste, il peut :
- Proposer une alternative.
- Demander une modification du CDC.
- Escalader à l'utilisateur.
La négociation est bloquante : tant qu'elle n'est pas résolue, le Module 2 ne peut pas produire SPEC1.

### Innovation 4 — Versionnage Sémantique
Système de versionnage qui stocke chaque version de CDC2 et de SPEC1, avec numéro de version, diff, signature (qui a validé, quand, verdict), et lien de dépendance (si CDC2 change, SPEC1 est marqué obsolète).

### Innovation 5 — RAG Partagé avec Filtres
Une seule collection vectorielle avec des filtres de métadonnées (`module=cdc`, `module=spec`, `module=both`). Le Module 1 filtre sur `cdc`, le Module 2 sur `spec`. Une seule pipeline d'ingestion, une seule base à maintenir.

### Innovation 6 — Feedback Loop SPEC1 → CDC2
Si le Module 2 découvre une information qui remet en cause CDC2, il peut :
- Mettre à jour CDC2 avec la nouvelle information.
- Demander une validation via la boucle de validation du Module 1.
- Stocker la correction dans le ProjectContext.

### Innovation 7 — Tableau de Bord unifié
Interface qui montre en temps réel : état de CDC1, CDC2, SPEC1, calculs, historique des modifications, alertes (incohérences, négociations en cours).

### Innovation 8 — Mode Simulation (dry-run)
Mode qui permet à l'utilisateur de tester ses choix sans valider. Utilise les mêmes calculs que les modules, mais ne stocke pas les résultats. Affiche un aperçu des conséquences.

### Tableau récapitulatif

| Innovation | Problème résolu | Impact |
|---|---|---|
| 1. Contexte Partagé | Rupture de contexte | Cohérence |
| 2. Cache de Calcul | Recalculs inutiles | Performance |
| 3. Négociation M1-M2 | CDC irréaliste | Cohérence |
| 4. Versionnage Sémantique | Pas de traçabilité | Traçabilité |
| 5. RAG Partagé avec Filtres | Duplication | Maintenance |
| 6. Feedback Loop SPEC1→CDC2 | Pas d'apprentissage | Apprentissage |
| 7. Tableau de Bord unifié | Pas de visibilité | UX |
| 8. Mode Simulation | Pas d'exploration | UX |

## Pont d'approvisionnement (Data Pipeline) — 2026-12-03

### Architecture en 5 couches

[Sources Web] → [Collecteur] → [Normaliseur] → [Enrichisseur] → [Routeur] → [Indexeur]
                                                                                      ↓
                                                              ┌───────────────────────┴───────────────────────┐
                                                              ↓                                               ↓
                                                    [BDD Relationnelle]                              [BDD Vectorielle]
                                                    (règles d'art, CDC)                              (RAG_CDC, RAG_SPEC)

### Couche 1 — Collecteur (Ingestion brute)
- Récupère les documents depuis les sources web (PDF, HTML, Markdown, JSON, dépôts GitHub).
- Stocke les fichiers bruts dans `raw/<source_id>/<date>/<fichier>` avec `_metadata.json` (URL, date, licence, checksum SHA-256, taille).
- Rate limiting : 1 req/sec par domaine. Reprise sur erreur : 3 tentatives avec backoff exponentiel. Cache local : si checksum identique, pas de re-téléchargement.

### Couche 2 — Normaliseur (Conversion de format)
- Convertit tous les documents en Markdown structuré (UTF-8 sans BOM), stocké dans `normalized/<source_id>/<document_id>/content.md` + `_metadata.json`.
- PDF → Markdown : `pdf-parse` ou LLM vision (Gemini, GPT-4o) pour les schémas.
- HTML → Markdown : `cheerio` + `turndown`, suppression navigation/publicités.
- KiCad (`.kicad_sym`, `.kicad_mod`, `.kicad_sch`) → Markdown descriptif.
- `.kicad_dru` → JSON structuré (règles DRC).
- Chunking sémantique : chaque section (`##`) est un chunk, les tableaux restent entiers.

### Couche 3 — Enrichisseur (Extraction de métadonnées)
- Ajoute les métadonnées obligatoires : `document_type`, `module` (cdc/spec/both), `function`, `component`, `context`, `source`, `version`, `language`, `chunks_count`, `rules_extracted`.
- Extrait les règles d'art (calcul, compatibilité, dimensionnement) via LLM, au format JSON : `rule_id`, `category`, `name`, `formula`, `inputs`, `outputs`, `constraints`, `source_url`, `source_type`, `version`, `status`.
- Stocke dans `enriched/` + JSON règles.

### Couche 4 — Routeur (Aiguillage vers les BDD)
- Règle d'art → BDD relationnelle (`Rule`) + `RAG_SPEC/Regles`.
- CDC historique → BDD relationnelle (`CdcReference`) + `RAG_CDC/CDC_References`.
- Datasheet → `RAG_SPEC/Datasheets`.
- Application note → `RAG_SPEC/Application_Notes`.
- Standard (IPC) → `RAG_SPEC/Standards`.
- Composant → `RAG_SPEC/Composants` + `ComponentCatalog`.
- Template de CDC → `RAG_CDC/Templates`.
- Applique les conventions de nommage (kebab-case/snake_case, sans accents).

### Couche 5 — Indexeur (Vectorisation)
- Découpe les documents en chunks sémantiques (500-1500 tokens).
- Génère les embeddings avec un modèle unique (document + requête).
- Stocke dans `rag_data/<collection>/<document_type>/` : `<doc>.md`, `<doc>.chunks.json`, `<doc>.meta.json` ; index vectoriel `vector/<collection>.index.json` (embedding local-hash).
- Index sur `module`, `component`, `function`.

### Structure de données cible

**BDD relationnelle (Prisma) :**
- `RuleCategory` : id, name, description
- `Rule` : id, category_id, name, formula, inputs (json), outputs (json), constraints (json), source_url, source_type, version, status, created_at, updated_at
- `RuleApplication` : id, rule_id, project_id, inputs (json), outputs (json), applied_at, applied_by
- `RuleValidation` : id, rule_id, test_case (json), expected_output (json), actual_output (json), status, tested_at
- `CdcReference` : id, function, name, context, source_url, version, status
- `ComponentCatalog` : id, reference, manufacturer, datasheet_url, footprint, package, price, stock

**BDD vectorielle :**
- `chunks` : id, content, embedding, document_type, module, function, component, context, source_url, path, created_at

### Arborescence physique

rag_data/
  RAG_CDC/
    CDC_References/<Fonction>/<Nom_Projet>/<Fichier>.md
    Regles_Art/<Domaine>/<Regle>.md
    Templates/<Type_CDC>/<Template>.md
  RAG_SPEC/
    Datasheets/<Fabricant>/<Composant>/<Application>/<Fichier>.md
    Application_Notes/<Fabricant>/<Reference>/<Fichier>.md
    Formules/<Domaine>/<Formule>.md
    Composants/<Reference>/<Fiche>.md
    Standards/<Organisme>/<Standard>/<Fichier>.md

### Scripts du pipeline

| Script | Rôle | Entrée | Sortie |
|---|---|---|---|
| `collector.ts` | Télécharger les sources | URLs | `raw/` |
| `normalizer.ts` | Convertir en Markdown | `raw/` | `normalized/` |
| `enricher.ts` | Extraire métadonnées + règles | `normalized/` | `enriched/` + JSON règles |
| `router.ts` | Aiguiller vers BDD/rag_data | `enriched/` | `Rule`, `rag_data/` |
| `indexer.ts` | Vectoriser les chunks | `rag_data/` | BDD vectorielle |
| `pipeline.ts` | Orchestrer les 5 couches | - | Logs + résultats |

### Défis et mitigations

| Défi | Mitigation |
|---|---|
| Hétérogénéité des formats | Normaliseur multi-format (PDF, HTML, KiCad, Markdown) |
| Qualité des sources | Validation des métadonnées (champs obligatoires) |
| Volume des données | Pipeline incrémental (checksum, pas de réingestion) |
| Chunking sémantique | Chunking par section, tableaux entiers |
| Cohérence des embeddings | Modèle unique (document + requête) |
| Mise à jour périodique | Cron + détection des changements (checksum) |
| Doublons | Détection SHA-256 + déduplication |
| Licences | Stockage dans `_metadata.json` + vérification avant ingestion |

### Sources web identifiées (17)
1. JLCPCB-KiCad-Library (composants KiCad)
2. CircuitSnips (sous-circuits KiCad)
3. TI Application Notes (règles d'art)
4. PCB Parts MCP Server (382 sources de règles)
5. KiCad Custom DRC Rules (`.kicad_dru`)
6. KiCAD-Custom-DRC-Rules-for-JLCPCB (règles DRC JLCPCB)
7. Footprintku AI (DFM-oriented ECAD Library)
8. Awesome PCB Workflow (outils open-source)
9. Awesome KiCad Projects (projets open-source)
10. pcb-designs (mp-se) (PCB testés)
11. AtlasPCB — 12 DFM Changes (règles DFM chiffrées)
12. T/ZSA 304-2025 (standard chinois DFM/Reliability)
13. IPC Standards (IPC-2221, IPC-7351, IPC-2222)
14. DigiKey, Octopart, Mouser (datasheets)
15. Archive Team — IC Datasheets (sources de secours)
16. FireFish (Zenodo) (projet open-hardware complet)
17. KiCad Documentation officielle

## Boucle de validation du Module 3 (Conception) — 2026-12-03

### Principe
La boucle du Module 3 fonctionne exactement comme celles des Modules 1 et 2 : l'utilisateur modifie `DESIGN1`, clique sur « Vérifier », le Module 3 (Passe 2) rend un verdict VERT/ROUGE. La boucle ne s'arrête que sur un verdict VERT.

### Flux de la boucle (Module 3)

[SPEC1 + ProjectContext]
       ↓
[Module 3 — Passe 1 : Génération] → [DESIGN1 préliminaire]
       ↓
[Édition utilisateur]
(vérifie la netlist, ajuste le placement, accepte/refuse les optimisations)
       ↓
[Utilisateur clique "Vérifier"]
       ↓
[Module 3 — Passe 2 : Verdict]
       ↓
┌───────────────┴───────────────┐
↓                               ↓
[Verdict ROUGE]          [Verdict VERT]
↓                               ↓
Retour à l'édition      [DESIGN1 validé] → Module 4

### Interface de vérification (liste rétractable)

Comme pour les Modules 1 et 2, l'interface est une liste rétractable de propositions à sélectionner. Les critères sont typés : obligatoire (Niveau 1), contextuel (Niveau 2), optionnel (Niveau 3). Chaque critère est replié par défaut (titre visible), déplié au clic (options à sélectionner).

Exemple de critères pour `DESIGN1` :
- Critère 1 — Netlist complète (obligatoire) : tous les composants de SPEC1 sont dans la netlist, toutes les connexions sont définies, aucun net orphelin.
- Critère 2 — Placement dans le cadre 30x30mm (obligatoire) : tous les composants sont dans le cadre, aucun chevauchement, C2 à moins de 5mm de U1.
- Critère 3 — Connecteur sur le bord supérieur (obligatoire) : J1 est sur le bord supérieur (Y=0mm).
- Critère 4 — LED sur le bord (contextuel).
- Critère 5 — Validation DRC/ERC (obligatoire).
- Critère 6 — Simulation first-pass (obligatoire).
- Critère 7 — Optimisations Niveau 3 (optionnel).
- Critère 8 — Points d'attention (optionnel).

### Contenu du verdict (Passe 2)

**Statut global :** VERT ou ROUGE.

**Points bloquants (verdict ROUGE) :**
- Netlist incomplète : un composant de `SPEC1` n'est pas dans la netlist.
- Placement hors cadre : un composant est en dehors du cadre 30x30mm.
- Chevauchement : deux composants se chevauchent.
- Contrainte de placement violée : C2 n'est pas à moins de 5mm de U1.
- DRC/ERC échoué : une règle de conception est violée.
- Simulation échouée : la fréquence, le courant ou la dissipation ne sont pas conformes.

**Points d'attention (non bloquants) :**
- Optimisations refusées : « vous avez refusé le plan de masse, êtes-vous sûr ? ».
- Points d'attention non traités : « vérifier la dissipation thermique du NE555 ».
- Alternatives proposées : « un NE555 en SOIC-8 réduirait l'encombrement, mais nécessite un PCB CMS ».

**Historique :**
- Ce qui a changé depuis la dernière passe (diff entre la version précédente et la version actuelle).
- Les décisions prises (acceptées/refusées) et leur justification.

### Critères de vérification (typés)

**Critères obligatoires (Niveau 1) :**
- Netlist complète (tous les composants de `SPEC1` sont présents, toutes les connexions sont définies).
- Placement dans le cadre (aucun composant hors cadre, aucun chevauchement).
- Contraintes de placement respectées (C2 à moins de 5mm de U1, J1 sur le bord supérieur, D1 sur le bord).
- DRC/ERC passé (pas de violation des règles de conception).
- Simulation first-pass conforme (fréquence, courant, dissipation dans les tolérances).

**Critères contextuels (Niveau 2) :**
- Cohérence avec les CDC historiques : « un CDC similaire a placé les composants différemment, voulez-vous voir ? ».
- Cohérence avec les règles de placement : « placer les composants par blocs fonctionnels » (règle d'art).
- Cohérence avec `ProjectContext` : « vous aviez refusé la LED CMS, le placement actuel utilise une LED traversante, c'est cohérent ».

**Critères optionnels (Niveau 3) :**
- Optimisations proposées : « ajouter un plan de masse », « rapprocher R1 et R2 », « utiliser un NE555 SOIC-8 ».
- Alternatives de placement : « placer D1 sur le bord inférieur pour une meilleure visibilité ».
- Alternatives de routage : « router la piste de signal en premier, puis l'alimentation ».

### Stockage (traçabilité)

Chaque verdict est stocké dans une table `DesignValidation` :
- `id` (uuid), `design_id` (fk → `DESIGN1`), `verdict` (VERT/ROUGE), `points_bloquants` (json), `points_attention` (json), `optimisations_acceptees` (json), `optimisations_refusees` (json), `validated_by` (string), `validated_at` (timestamp), `diff_from_previous` (json).

Chaque sélection de l'utilisateur est stockée dans `DesignSelection` :
- `id` (uuid), `validation_id` (fk → `DesignValidation`), `criterion_id` (string), `selected_option` (string), `justification` (text, optionnel), `selected_at` (timestamp).

### Lien avec les innovations
- **Contexte Partagé (`ProjectContext`)** : la boucle met à jour le `ProjectContext` avec les décisions du Module 3 (optimisations acceptées/refusées, placements ajustés).
- **Cache de Calcul (`CalculationCache`)** : la boucle réutilise les valeurs calculées par le Module 2, et les stocke si de nouvelles valeurs sont calculées.
- **Négociation** : si la Passe 2 détecte une incohérence avec `SPEC1`, elle peut déclencher une négociation avec le Module 2 (ex: « le placement ne peut pas respecter la contrainte C2 < 5mm, il faut changer le boîtier du NE555 »).
- **Versionnage Sémantique** : chaque version de `DESIGN1` est stockée avec son diff.
- **Feedback Loop** : si la Passe 2 détecte une information qui remet en cause `SPEC1`, elle peut remonter l'information au Module 2.
- **Tableau de Bord** : l'utilisateur voit l'état de `DESIGN1` en temps réel, avec le verdict et les points bloquants.
- **Mode Simulation** : l'utilisateur peut tester des placements sans valider.

### Défis à anticiper
1. **Performance** : chaque Passe 2 déclenche une vérification complète (netlist, placement, DRC/ERC, simulation). Il faut que ce soit rapide (< 5 secondes).
2. **Complexité de l'interface** : avec 8 critères, l'utilisateur peut être submergé. Il faut une interface claire, avec des critères regroupés par thème.
3. **Négociation** : si la Passe 2 détecte une incohérence avec `SPEC1`, la négociation peut être longue. Il faut un mécanisme de résolution rapide.
4. **Traçabilité** : chaque sélection doit être stockée avec sa justification. Cela peut générer beaucoup de données.

## Outils open source pour le Module 3 (Placement + Netlist) — 2026-12-03

Plusieurs outils open source peuvent faciliter la pose (placement) et la génération de netlist pour le Module 3 (Conception). Beaucoup sont des outils Python natifs compatibles KiCad, avec un haut degré d'automatisation.

### 1. Traceforge — le plus complet, adapté à l'architecture « IA + règles »
Agent IA open source conçu pour KiCad, capable de générer des schémas, effectuer le placement, le routage et exécuter les vérifications DRC/ERC à partir d'une description en langage naturel.
- **Pose** : pose automatique des composants selon les spécifications de conception (design spec).
- **Netlist** : génère des schémas avec connexions netlist claires et lisibles, prend en charge la correspondance schéma/PCB.
- **Points forts** : architecture (spec → schéma → PCB → pose/routage → vérification) correspond presque parfaitement au flux `SPEC1 → DESIGN1`. Peut servir de serveur MCP à Claude Code/Cursor.

### 2. kicad-tools — la bibliothèque la plus adaptée aux « agents IA »
Boîte à outils Python conçue spécifiquement pour les agents IA (LLM), sorties au format JSON, sans interface graphique KiCad.
- **Pose** : module `PlacementOptimizer`, optimisation du placement basée sur la physique (force-directed) et algorithmes évolutifs. Peut servir d'interface de raisonnement pour les LLM (l'IA décide de la stratégie, l'outil exécute les calculs géométriques).
- **Netlist** : parse les fichiers schématiques et extrait les informations de netlist.
- **Avantage** : philosophie (sortie JSON, CLI, API Python) idéale pour l'intégration backend.

### 3. pyplacer — placement autonome, léger et lisible
Outil open source (licence BSD) utilisant le recuit simulé (Simulated Annealing) pour minimiser la longueur totale des connexions, les chevauchements et la congestion de routage.
- **Pose** : lit un `.kicad_pcb` avec composants non placés, exécute le recuit simulé, génère un nouveau fichier avec les composants placés.
- **Positionnement** : « point de départ » pour l'expérimentation, adapté aux cartes peu denses, non à la fabrication directe. Peut servir de moteur de placement local rapide pour le Module 3.

### 4. circuit-weaver — optimisation du placement prête à l'emploi
Bibliothèque d'automatisation KiCad avec workflow complet, commande dédiée `optimize-placement`.
- **Pose** : `circuit-weaver optimize-placement` optimise directement le placement à partir d'un fichier YAML décrivant la conception.
- **Netlist** : génère de vrais fichiers `.kicad_sch` et effectue une validation stricte.
- **Avantage** : compétence `kicad_pcb_place` pour le placement guidé (scénarios avec intervention humaine).

### Recommandation pour le Module 3
- **Option A (privilégiée)** : `kicad-tools` comme moteur d'exécution — `PlacementOptimizer` appelé par le Module 3 comme « bibliothèque de règles » ; l'IA (Niveau 3) décide de la stratégie, `kicad-tools` exécute le calcul géométrique et génère la netlist.
- **Option B** : `Traceforge` comme référence de workflow complet (spec → pose/routage), notamment l'usage de l'IA pour générer un `design.yaml` (contenant la netlist) puis effectuer le placement.
- **Option C** : `pyplacer` comme algorithme de placement rapide pour cartes simples (ex: clignotant LED) à valider.

`kicad-tools` et `Traceforge` sont les plus adaptés au flux « IA + règles + BDD ».

## Architecture RAG locale (2026-12-03)

### Principe
La BDD vectorielle est locale (sur le poste Tauri), découplée de la BDD relationnelle Neon (qui reste la BDD web). Le RAG local garantit la latence, la confidentialité et la disponibilité hors-ligne.

### Technologie
Fichiers JSON + embedding local-hash (`src/lib/rag/vector.ts` L.32-50, L.75-93). Index `vector/rag_cdc.index.json` et `vector/rag_spec.index.json`. Pas de SQLite-vec ni LanceDB.

### Arborescence sémantique
Les documents sont organisés selon une arborescence dont les noms de fichiers et de dossiers portent le contexte :

RAG/
  Datasheets/
    <Fabricant>/
      <Composant>/
        <Application>/
          <Fichier>.md (ou .pdf)
  CDC_References/
    <Fonction>/ (ex: Alimentation_5V, Redresseur, Oscillateur)
      <Nom_Projet>/
        <Fichier>.kicad_sch
        <Fichier>.md (contexte)
  Application_Notes/
    <Fabricant>/
      <Reference>/
        <Fichier>.md
  Standards/
    <Organisme>/ (ex: IPC, IEC)
      <Standard>/
        <Fichier>.md

Chaque chunk vectorisé porte des métadonnées : `document_type`, `function`, `component`, `context`, `path`. Le retrieval filtre par métadonnées avant la recherche vectorielle.

### Sources web identifiées (10)
1. Octopart (moteur de recherche de composants)
2. DigiKey (distributeur majeur)
3. Texas Instruments — Application Notes
4. IPC Store — Standards PCB
5. CircuitSnips (bibliothèque de sous-circuits KiCad)
6. JLCPCB-KiCad-Library (bibliothèque de composants KiCad)
7. Mouser — Library Loader (SamacSys)
8. Archive Team — IC Datasheets
9. FireFish (Zenodo) — Exemple de projet open-hardware complet
10. KiCad Documentation officielle

### Sources prioritaires (3)
1. JLCPCB-KiCad-Library : 50 composants de base avec symboles, empreintes, datasheets liées, prix.
2. CircuitSnips : sous-circuits KiCad prêts à l'emploi, classés par fonction (régulateur, protection, oscillateur, etc.).
3. TI Application Notes : règles d'art explicites, citables, pour le Niveau 1 (Moteur de Règles).

### Lien avec la pyramide à 3 niveaux
- Niveau 1 (Règles) : enrichi par les documents structurés (datasheets, application notes). Chaque règle peut citer sa source.
- Niveau 2 (Intelligent) : apprentissage par similarité via l'arborescence des CDC. Les corrections de l'utilisateur alimentent la base.
- Niveau 3 (Créatif) : propositions créatives ancrées dans un CDC existant ou une application note, avec citation.

## État réel de l'implémentation (2026-12-04)

Les Modules 1-3 sont implémentés, mais pas dans les dossiers canoniques documentés. Voici les chemins réels :

### Module 1 — CDC
- `src/lib/pcb/cdc-gate.ts`, `cdc-validation-state.ts`, `negative-constraints.ts`, `incoherence-detector.ts`
- `src/app/api/pcb/requirements/` (parse, add, compile)
- `src/app/api/cdc/validation-state/` (endpoint dédié)
- `src/components/layout/CdcValidationChecklist.tsx`, `cdc-gate-actions.tsx`
- Tables Prisma : `RequirementForm`, `RequirementAnswer`, `CDCDocument`, `CDCSelection`, `PcbRequirement`, `PcbCheckpoint`
- Tests : `compile/route.test.ts`, `parse/route.test.ts`, `add/route.test.ts`, tests unitaires gate

### Module 2 — Compilation
- `src/lib/pcb/calculator/led-flasher.ts`
- `src/lib/ai/ai-engine.ts`, `groq-client.ts`, `providers.ts`
- `src/lib/utils/llm-cache.ts`, `llm-budget.ts`, `llm-guard.ts`
- `src/app/api/pcb/requirements/validate/`
- Tables Prisma : `LlmCacheEntry`, `LlmDailyUsage`, `LlmProviderCooldown`, `PcbVersion`
- Tests : `groq-client.test.ts`, `llm-budget.test.ts`, `llm-guard.test.ts`, `validate/route.test.ts`
- Note : SPEC1 est implémenté via les champs `spec1Calculations` et `spec1Complete` (pas de module `src/lib/spec/` dédié).

### Module 3 — Conception
- `src/lib/pcb/netlist-validation.ts`, `netlist-guidance.ts`, `netlist-plan.ts`, `pin-diagnostics.ts`, `placement.ts`, `design-review.ts`, `design-review-engine.ts`, `simulation.ts`, `drc.ts`, `kicad-file-reader.ts`, `kicad-path.ts`
- `src/components/pcb/VisualComparisonOverlay.tsx`
- `src/app/api/pcb/` (analyze, place, design-review, simulate, board/render)
- Tables Prisma : `PcbComponent`, `PcbPin`, `PcbNet`, `PcbProposal`, `PcbValidation`, `ComponentCatalog`, `ComponentPrice`
- Tests : `netlist-*.test.ts`, `placement.test.ts`, `verify-placement.test.ts`, `drc.test.ts`, `pin-diagnostics.test.ts`, `design-review-engine.spec.ts` (E2E)

### Module 4 — Pose/Routage (partiel)
- `src/lib/pcb/kicad-bridge.ts`, `kicad-desktop.ts`, `board-lock.ts`
- `src/app/api/pcb/` (route, autoroute, export/*, projects/[id]/routing-attempts)
- Tables Prisma : `PcbRoutingAttempt`, `PcbVersion`, `PcbCheckpoint`
- Tests : `autoroute.spec.ts`, `export.spec.ts`, `export-ui.spec.ts`, `ipc.spec.ts`, `kicad-status.spec.ts`
- Dettes actives : `D-PCB-AUTOROUTER-ABSENT`, `D-PCB-KICAD-IPC-GUI-DEPENDENCY`, `D-PCB-KICAD-VERSION-DEPENDENCY`
- Note : les dettes `D-PCB-*` référencent des fichiers Rust inexistants (`src-tauri/src/pcb/*.rs`). À corriger dans DETTES.md (sous-étape dédiée ultérieure).

### Architecture BDD hybride
- `src/lib/prisma-local.ts`, `prisma-web.ts`, `src/lib/db/mode.ts`, `src/lib/vector/*`, `scripts/generate-clients.mjs`, `prisma/schema.web.prisma`
- Documentée dans `docs/ARCHITECTURE_BDD.md`

---

## Chantier 5 - Optimisation de placement (Module 3) : 15 innovations (2026-12-13)

**Objectif :** transformer la validation d'emplacement MGF en une boucle d'optimisation fiable, persistante et mesurable.
**Source :** 10 innovations de l'échange coordinateur du 2026-12-13 + 5 innovations de la seconde vague (même date), consolidées selon le rapport d'analyse du 2026-12-13 (Lot A serveur, Lot B UI, Lot C qualité).
**Statut global (2026-12-14) :** Lot A **clos**, Lot B **clos**, Lot C **clos** (C.1 reportée).

### Tableau de synthèse

| # | Innovation | Priorité | Effort | Dépend de | Statut |
|---|---|---|---|---|---|
| 1 | Schéma JSON strict (Zod) | Haute | Faible | - | Implémentée - A.2 |
| 2 | Amorce initiale (flux adopté) | Haute | Faible | A.1 | Implémentée - A.3 |
| 3 | RAG topologique | Moyenne | Élevé | C.2 (feedback) | **Reportée** (corpus absent) |
| 4 | Vérification outil (measure → place → verify) | Haute | Moyen | A.1, A.2 | Implémentée - A.5 |
| 5 | Anchors (connecteurs, ICs figés) | Haute | Faible | A.1 | Implémentée - A.4 |
| 6 | Consensus multi-agent (3 IA → cross-review) | Moyenne | Moyen | A.6 | Implémentée - C.4 + C.7 |
| 7 | Score multi-critères | Moyenne | Moyen | A.6 | Implémentée - B.5 |
| 8 | Feedback loop (RLHF-like) | Moyenne | Élevé | C.4 | Implémentée - C.2 |
| 9 | Vérification routabilité (proxy) | Moyenne | Moyen | A.6 | Implémentée - C.3 |
| 10 | Cache d'optimisation | Basse | Faible | A.6 | Implémentée - C.5 |
| **11** | **Placement composant par composant** | **Haute** | Moyen | A.5 | **Implémentée - A.7** |
| **12** | **Anchors + movable dynamique** | **Haute** | Faible | A.4 | **Implémentée - A.4** |
| **13** | **Score incrémental (par composant)** | **Haute** | Moyen | A.6, A.7 | **Implémentée - B.5** |
| **14** | **Correction ciblée (composants fautifs)** | Moyenne | Moyen | B.5 | **Implémentée - C.6** |
| **15** | **Consensus multi-agent par composant** | Moyenne | Élevé | A.7, C.6 | **Implémentée - C.7** |

Les innovations **11, 12, 13** sont critiques : elles transforment le MGF d'un générateur de placements globaux en **optimiseur composant par composant** avec vérification à chaque étape. Elles doivent être intégrées **avant** le Lot B (UI).

### Lot A - Fondations serveur (testable sans UI)

**Objectif :** rendre le flux adopté explicite et la génération de propositions persistante, avant toute modification UI.

| Sous-étape | Innovation(s) | Contenu | Effort |
|---|---|---|---|
| **A.1** | — (prérequis) | `AdoptedFlux` (entité + `getAdoptedFlux`/`setAdoptedFlux`/`adoptFluxFromRun`) + route `POST /api/pcb/flux/adopt` | Faible |
| **A.2** | #1 (schéma JSON strict) | Schéma Zod strict de la réponse LLM (`placement[]`, `rationale`). Rejet de toute proposition hors schéma. | Faible |
| **A.3** | #2 (amorce initiale) | Le prompt LLM inclut le placement initial du flux adopté ; `optimizePlacement` le reçoit comme **amorce** (pas from scratch). | Faible |
| **A.4** | #5 + #12 (anchors) | `anchors[]` (connecteurs, ICs) dans `AdoptedFlux` + movable dynamique ; le prompt interdit leur déplacement. | Faible |
| **A.5** | #4 (vérification outil) | Boucle measure → place → verify : chevauchements, hors-cadre, présence de tous les composants. Rejet si échec. | Moyen |
| **A.6** | — (persistance) | Route `POST /api/pcb/flux/place-optimize` (admin, `runtime='nodejs'`, `maxDuration=300`). Persistance `proposals/<runId>.json` + `index.json`. | Moyen |
| **A.7** | #11 (composant par composant) | Le prompt LLM demande **un seul composant à la fois** (les autres figés), vérification après chaque placement, relance avec feedback précis si invalide. | Moyen |

**Critère de succès Lot A :** `AdoptedFlux` lisible/écrivable ; 1 proposition par appel persistée et indexée ; 0 proposition acceptée avec chevauchement ou hors-cadre ; 100 % des références conservées ; **chaque composant est placé dans un état valide, vérifié après chaque mouvement**.

### Lot B - UI et validation (testable en navigateur)

**Objectif :** brancher l'UI sur le nouveau flux (1 clic = 1 proposition) et vérifier en runtime.

| Sous-étape | Innovation(s) | Contenu | Effort |
|---|---|---|---|
| **B.1** | — | `workflow-steps.tsx` : « Valider emplacement » → `place-optimize`. Compteur `#n/10` dérivé de l'index persisté (plus de localStorage seul). | Faible |
| **B.2** | — | Bouton « Appliquer cette proposition » → met à jour `AdoptedFlux` avec le nouveau placement. | Faible |
| **B.3** | #7 (score multi-critères) | Score : `0.3*(1-chevauchements) + 0.3*(1-hpwl_normalisé) + 0.2*(1-hors_cadre) + 0.2*(préservation_relationnelle)`. | Moyen |
| **B.4** | — | Vérification navigateur (3 largeurs) + capture d'écran. | Faible |
| **B.5** | #13 (score incrémental) | Après chaque placement de composant, calculer un score local. Si < seuil : rejeter et relancer le LLM pour ce composant uniquement. | Moyen |

**Critère de succès Lot B :** 1 clic = 1 proposition ; navigation #1/10 → #10/10 → #1 ; score corrélé à la qualité visuelle ; application met à jour le plateau ; **chaque composant a un score local et les composants fautifs sont identifiés**.

### Lot C - Amélioration de la qualité (RAG et feedback)

**Objectif :** améliorer la pertinence des propositions une fois le socle (A+B) stable.

| Sous-étape | Innovation(s) | Contenu | Effort |
|---|---|---|---|
| **C.1** | #3 (RAG topologique) | Enrichir `rag_spec` avec des exemples de placement (paires initial → optimisé) et des violations. **Reportée** : le corpus ne contient aucune paire de placement ; il dépend de C.2 (feedback) pour être constitué. | Élevé |
| **C.2** | #8 (feedback loop) | À chaque rejet/application, stocker la paire dans `feedback.json` et l'injecter dans le RAG. | Élevé |
| **C.3** | #9 (routabilité) | Proxy de routage (Manhattan) avant acceptation ; rejeter si congestion > 80 %. | Moyen |
| **C.4** | #6 (multi-agent consensus) | 3 propositions (groq, gemini, cloudflare) → cross-review → sélection par consensus. | Moyen |
| **C.5** | #10 (cache) | Hasher l'entrée, cache dans `placement-cache.json`. | Faible |
| **C.6** | #14 (correction ciblée) | Identifier les composants avec score local < seuil et relancer le LLM **uniquement** pour eux. | Moyen |
| **C.7** | #15 (consensus par composant) | 3 LLM proposent une position pour un composant, vote/médiane. | Élevé |

**Critère de succès Lot C :** juge > 7 systématique (RAG topologique) ; taux d'acceptation > 70 % après 5 itérations ; routage Freerouting réussi > 95 % ; temps de réponse < 1 s sur cache hit ; **correction ciblée : temps proportionnel au nombre de composants fautifs, pas au total**.

### Dettes associées

| ID | Sévérité | Objet | Résolution |
|---|---|---|---|
| `D-MGF-ADOPTED-FLUX-IMPLICITE` | Haute | Flux adopté non explicite | A.1 |
| `D-MGF-ANCHORS-ABSENTS` | Haute | Aucune contrainte sur les composants critiques | A.4 |
| `D-MGF-VERIFICATION-SANS-OUTIL` | Haute | Pas de vérification chevauchement/hors-cadre | A.5 |
| `D-MGF-FEEDBACK-NON-INTEGRE` | Moyenne | Feedback utilisateur non mémorisé | C.2 |
| `D-MGF-PROPOSALS-NON-INDEXEES` | Basse | Propositions non indexées | A.6 |
| `D-MGF-PLACEMENT-RAG-SCOPE` | Basse | RAG dans le prompt LLM uniquement | À statuer (décision `(cs)`) |
| `D-MGF-RAG-TOPOLOGIQUE-REPORTE` | Basse | RAG topologique reporté (corpus absent) | Après C.2 |
| `D-MGF-PLACEMENT-GLOBAL-NON-COMPOSANT` | Haute | Le LLM place tous les composants d'un coup | A.7 |
| `D-MGF-SCORE-NON-INCREMENTAL` | Moyenne | Score calculé en fin de parcours, pas par composant | B.5 |
| `D-MGF-CORRECTION-NON-CIBLEE` | Moyenne | Toute correction régénère tout le placement | C.6 |
| `D-MGF-CONSENSUS-NON-COMPOSANT` | Basse | Consensus global (3 IA), pas par composant | C.7 |

### Décisions à acter

| ID | Décision | Justification |
|---|---|---|
| `(cp)` | `AdoptedFlux` = référence unique du placement initial | Remplace les 2 sources concurrentes (`DESIGN1` + `selectedId`) |
| `(cq)` | 1 clic = 1 proposition persistée et indexée | Pas 10 variantes d'un coup |
| `(cr)` | `#n/10` = compteur d'itérations dérivé de l'index persisté | Plus de localStorage seul |
| `(cs)` | Le RAG alimente le **prompt LLM**, pas l'optimiseur déterministe | L'optimiseur est géométrique, le RAG est textuel |
| `(ct)` | Les `anchors` (connecteurs, ICs) sont **figés** | Contrainte mécanique/thermique |
| `(cu)` | La vérification (chevauchement/hors-cadre) est **bloquante** | Pas de placement invalide accepté |
| `(cv)` | **Placement composant par composant** (pas global) | Vérification à chaque étape, zéro chevauchement garanti (Innovation #11) |
| `(cw)` | **Score incrémental** par composant | Identification précise des composants fautifs (Innovation #13) |
| `(cx)` | **Correction ciblée** (ne régénérer que les fautifs) | Temps de correction proportionnel au nombre de fautifs (Innovation #14) |
| `(cy)` | **Consensus par composant** (3 LLM → médiane) | Robustesse aux hallucinations (Innovation #15) |

### Ordre d'exécution recommandé

1. **Lot A** (serveur, testable sans UI) - commencer par A.1, puis A.2-A.5, finir par A.6.
2. **Lot B** (UI, après A) - avec vérification navigateur.
3. **Lot C** (qualité, après B) - C.1 reste reportée tant que C.2 n'a pas produit de corpus.

---

## Chantier 6 - Middlewares de jugement MGF (Nets séquentiels + Déplacement MGF)

### Contexte
Module 3 (placement) clos à `d1da411`. P0/P2 (MGF Netlist déterministe) livrés (`b489290`, `4231f81`, `25d1668`, `c509e66`). Décisions `(df)` (netlist déterministe) et `(dg)` (C.4 déprécié) actées. La reconnaissance a identifié `BOARD_CHANGED` comme bloquant transverse, la non-persistance de l'état par net, et le hook de déplacement dans `PcbCanvas.tsx` L.652.

### Phasage validé
| Phase | Objet | Innovations | Statut | Commit |
|---|---|---|---|---|
| **A** | `ensureBoardFresh` + résolution `BOARD_CHANGED` | #1 | ✅ Clos | `68c11b2` |
| **B** | Correction séquentielle des nets (persistée, non-régression, rollback) | #2, #3, #5 | ✅ Clos | `a6c7a80` + `c94156f` |
| **C** | `evaluate-move` + verrouillage post-placement + ajustement auto MGF | #7, #8, #5 | ✅ Clos (partiel) | `99d1ff2` + `b4e76c5` + `9d87f1b` ; application auto dans `correct-net` reportée en C-bis |
| **C-bis** | Application auto MGF dans `correct-net` (chaîne `place/batch`, audit, rejet) | #8 | 🔄 En cours — socle livré (`70da17f` + `a029227`), reste test réel flag ON/OFF en session fraîche | — |
| **D** | Décisions `(di)`/`(dj)` + dettes + rapport de clôture | — | ⏳ À venir | — |
| Différé (partiel) | File FIFO, fantôme drag | — | ⏸️ Toujours différé | — |
| ~~Différé~~ → Phase E | Orientation #4, cache #6, routabilité #9, feedback #10 | #4, #6, #9, #10 | ♻️ Absorbé par E.2 / E.3 | — |

### Phase E — Règles d'art avancées MGF (20 innovations, 3 vagues)

Décision `(do)` : la Phase E complète le Chantier 6 avec les 20 innovations (10 initiales + 10 nouvelles), organisées en 3 vagues. Priorité E.1 (règles électriques critiques).

| Vague | Innovations | Objet | Effort | Dépend de | Statut |
|---|---|---|---|---|---|
| **E.1 — Règles électriques critiques** | #1, #2, #3 (dérivées), #12 | Distance **broche-à-broche** (table d'offsets statique) : C2 ≤ 5 mm de U1.8, R1/R2 ≤ 10 mm de U1.7, C1 ≤ 10 mm de U1.6/2 ; ordre **électrique** U1 → C2 → R1 → R2 → C1 → R3 → D1 → J1 `(dp)` | Faible | Axe 2 (clos) | 🔄 À venir |
| **E.2 — Règles d'assemblage** | #4, #13, #14, #15, #16, #17, #19 | Courtyard IPC-7351 (Level B 0,25 mm), clearance de bord (125/25/10 mil), orientation cohérente (0/90/180°), THT perpendiculaire, tombstoning (pads symétriques), via-in-pad interdit | Moyen | E.1 | ✅ clos code+tests+preuve script (runtime UI non prouvé, C3 non vérifiable) |
| **E.3 — Règles de qualité** | #5, #6, #7, #8, #9, #10, #11, #18, #20 | Regroupement fonctionnel (blocs analogique/numérique ; prérequis `D-MGF-DECOUPLING-DISTANCE` C2↔U1 21.63mm>5mm à traiter en E.3-a/E.2), séparation thermique, fiduciaux globaux/locaux, routabilité HPWL affinée, cache MGF, feedback loop | Moyen | E.2 | ✅ clos code+tests+preuve script (MGF-E3-a, runtime UI non prouvé) |

**Réconciliation avec l'ancien « Différé » :** #4 (orientation) est absorbé par E.2 ; #6 (cache), #9 (routabilité) et #10 (feedback) par E.3. File FIFO et fantôme drag restent différés.

**Décision `(dp)` :** l'ordre électrique remplace l'ordre centralité `(dk)` pour l'ordre **global** de placement ; `(dk)` reste valide pour le **départage** (IC > connecteur > passif, puis ordre de déclaration DESIGN1).

### Décisions attendues (Phase D)
- `(di)` : Déplacement manuel autorisé uniquement avant `appliedRunId != null` ; bouton `Déplacer` désactivé après `Placement appliqué ✓`.
- `(dj)` : En cas de blocage post-placement, MGF décide automatiquement d'un micro-déplacement borné (≤ 3 mm), scoré (≥ 80), journalisé, rejetable par l'utilisateur mais non modifiable manuellement.

### Dettes associées
- `D-MGF-BOARD-FRESHNESS-SYNC` : couverte par Phase A (résolue).
- `D-MGF-NETS-PERSISTENCE` : levée en Phase B partie 1 (`a6c7a80`).
- `D-MGF-MOVE-EMPREINTE-BBOX` : précision du score de déplacement (tailles d'empreintes estimées par bbox) - à tracer en Phase C.

### Progression
- Phase A close (`68c11b2`) ; Phase B close (`a6c7a80` + `c94156f`) ; Phase C en cours (`99d1ff2` + canvas/verrouillage/rapport).

---



## MGF Phase E.2 - Règles d'assemblage (2026-12-16)

- **E.2 (lot unique)** : 6 règles d'assemblage déterministes implémentées dans `src/lib/pcb/assembly-rules.ts` (courtyard IPC-7351 Level B proxy, clearance bord centre-bord 125/25/10 mil, orientation 0/90/180/270, THT/connecteur bord heuristique, tombstoning needs_review sans géométrie pads, via-in-pad needs_review sans données via/pad).
- **Intégration** : `src/app/api/pcb/flux/place-component/route.ts` retourne `assemblyRules` (best-effort, additif, non bloquant).
- **Tests** : `src/lib/pcb/assembly-rules.test.ts` 13/13 PASS. Non-régression ciblée PCB+CDC: 61 fichiers / 593 tests PASS (EXIT 0).
- **Typecheck** : `npm run typecheck` EXIT 0.
- **Preuve runtime (script direct, état cmxcgfelq00002ofc4sty18if)** : `docs/sessions/preuves/2026-12-15/MGF-PHASE-E2/runtime.json` => 6 résultats; orientation OK; J1 clearance bord violée (centre-bord 3.0mm < 3.175mm, 125 mil) marquée needs_review (proxy centre-bord); courtyard/THT/tombstoning/via-in-pad needs_review (géométrie absente).
- **Dettes** : `D-MGF-E2-RULES-NON-PROUVE` (Moyenne), `D-MGF-E2-RULES-FILE-ONLY` (Basse). `D-MGF-DECOUPLING-DISTANCE` non clôturée (hors périmètre preuve E.2).
- **Limites** : pas de preuve UI/canvas (C3 non vérifiable), pas de géométrie courtyard/pads/vias dans le modèle courant, pas de persistance Prisma (A6 non validé).


## MGF-E3-a - Règles de qualité (2026-12-16)

- **MGF-E3-a (lot unique, nommage anti-collision NET E.3)** : 6 domaines explicites roadmap E.3 implémentés dans `src/lib/pcb/quality-rules.ts` (regroupement fonctionnel, séparation thermique, fiduciaux globaux/locaux, routabilité HPWL affinée, cache MGF, feedback loop file-only).
- **Intégration** : `src/app/api/pcb/flux/place-component/route.ts` retourne `qualityRules` (best-effort, additif).
- **Tests** : `src/lib/pcb/quality-rules.test.ts` 15/15 PASS. Non-régression PCB+CDC: 62 fichiers / 608 tests PASS (EXIT 0).
- **Typecheck** : `npm run typecheck` EXIT 0.
- **Preuve runtime (script direct, design chargé, état cmxcgfelq00002ofc4sty18if)** : `docs/sessions/preuves/2026-12-15/MGF-PHASE-E3/runtime.json` => designLoaded=true ; HPWL=243.05mm OK (<500mm) ; cache miss/hit clé déterministe ; feedback loop file-only 0 entrée ; regroupement/thermique/fiduciaux needs_review (tags/données absents).
- **D-MGF-DECOUPLING-DISTANCE** : non couverte par MGF-E3-a (regroupement fonctionnel = centroïdes analogique/numérique, pas règle C2-U1 <=5mm) => dette maintenue active.
- **Dettes** : `D-MGF-E3-RULES-NON-PROUVE` (Moyenne), `D-MGF-E3-RULES-FILE-ONLY` (Basse), `D-MGF-E3-NOMMAGE-COLLISION-NET` (Basse).
- **Limites** : mapping #5/#7/#8/#11/#18/#20 non détaillé dans roadmap (seuls 6 domaines nommés implémentés) ; pas de preuve UI/canvas ; données thermiques/fiduciaux/tags fonctionnels absentes => needs_review.


## MGF-AXES-6-8-9 - ragHitsCount, itération 0, badge dégradé (2026-12-16)

- **Axe 6** : `PlacementState.ragHitsCount` ajouté (pattern CDC count). `place-component/route.ts` renseigne le count des hits RAG mappés avant sauvegarde.
- **Axe 8** : `iteration0` (snapshot initial DESIGN1: at/source/components ref,x,y,rotation) créé dans `buildPlacementState`, préservé par `refreshPlacementState` (backfill possible sur états existants).
- **Axe 9** : badge UI "Mode dégradé: placement déterministe (fallback LLM)" dans `workflow-steps.tsx` quand `placed[].source === 'fallback'` (data-testid `workflow-placement-degraded-badge`).
- **Tests** : placement-state 12/12 PASS (dont 2 nouveaux axes 6/8). PCB+CDC non-régression 62 fichiers / 610 tests PASS. Typecheck EXIT 0.
- **Preuve runtime script** : état réel `cmxcgfelq00002ofc4sty18if` avant sans iteration0/ragHitsCount; refresh backfill iteration0 (8 composants, source design1). `runtime.json`.
- **Axes reportés** : Axe 7 "Valider emplacement" ambigu (bouton déjà actif) ; Axe 10 réétalonnage congestion sans valeurs cibles. Dettes Basse tracées.
- **Dettes** : `D-MGF-RAGHITS-NON-PERSISTE` partiel, `D-MGF-ITERATION0-NON-PERSISTEE` partiel, `D-UI-BADGE-DEGRADE-ABSENT` partiel, `D-UI-VALIDER-EMPLACEMENT-AMBIGU` active, `D-MGF-CONGESTION-RETALONNAGE-SANS-CIBLE` active.


## MGF - Découplage C2-U1 (requalification, 2026-12-16)

- **Analyse** `c04a1cf` (`docs/sessions/preuves/2026-12-15/MGF-DECOUPLING-DISTANCE-SPEC/RAPPORT.md`): DESIGN1 source C2(38,8)/U1(20,20) = centre-à-centre 21.633mm (>5). Runtime actuel U1(35,30.5)/C2(43.31,23.69) = pin-à-pin C2.1-U1.8 3.606mm <= 5mm (contrainte E.1 satisfaite).
- **Arbitrage (coordinateur, 2026-12-16)**: référentiel runtime pin-à-pin fait foi.
- **`D-MGF-DECOUPLING-DISTANCE`** requalifiée "résolution partielle" (Moyenne): runtime OK, DESIGN1 source inchangé.
- **Nouvelle dette**: `D-MGF-DECOUPLING-REFERENTIEL-AMBIGU` (Basse) — clarifier DESIGN1 figé vs mis à jour / centre-à-centre vs pin-à-pin.
## CDC Intelligence Engine — CDC-1 (2026-12-15)

- **E.1-CDC-a (Semantic IR)** : `src/lib/cdc/semantic-ir.ts` (types + `buildSemanticIR`/`parseSemanticIR`/`buildSemanticIrPrompt`). Extraction 6 champs (objectives, functions, actors, environment, needs, unknowns) + `source='CDC1'` + `validation_status`. LLM via `callGroq` + `acquireLlmGuard/hashKey`. Persistance additif `data/pcb-cdc/<projectId>/semantic-ir.json` (pas Prisma, A6 non validé) intégrée dans `src/app/api/pcb/analyze/route.ts` (non bloquant).
- **Preuve runtime** : `cmxcgfelq00002ofc4sty18if` => `validation_status='incomplete'`, unknown explicite "CDC1 vide - aucun champ extractible (needs_review)" (CDC1 texte absent en DB locale; pas d'invention).
- **Tests** : `src/lib/cdc/semantic-ir.test.ts` 6/6 PASS.
- **Dettes** : `D-CDC-SEMANTIC-IR-NON-PROUVE` (Moyenne), `D-CDC-IR-FILE-ONLY` (Basse), `D-CDC-RAG-M1-ABSENT` (Moyenne).
- **Limites** : RAG M1 non branché (CDC-7), pas d'UI, A1/A6 non validés.

## CDC Intelligence Engine — CDC-3 (2026-12-15)

- **Functional IR (E.1-CDC-b)** : `src/lib/cdc/functional-ir.ts` (types `FunctionalIR` = functions/subFunctions/dependencies/unknowns/source/validation_status ; `buildFunctionalIrPrompt`, `parseFunctionalIR`, `buildFunctionalIR`). Entrée = Semantic IR (CDC-1) + CDC1. Garde LLM `acquireLlmGuard`/`hashKey` (budget existant), pas d'invention (unknowns explicites).
- **Intégration** : `src/app/api/pcb/analyze/route.ts` (additif, après SemanticIR) génère/persiste `data/pcb-cdc/<projectId>/functional-ir.json` et expose `functionalIr` dans la réponse. Pas de table Prisma (A6 non validé), pas d'endpoint nouveau (A1 non validé).
- **Preuve runtime (code-path direct, CDC1 absent)** : `data/pcb-cdc/cmxcgfelq00002ofc4sty18if/functional-ir.json` => status `incomplete`, 0 fonction, unknown explicite "CDC1 vide et Semantic IR incomplet..." (aucune valeur inventée).
- **Tests** : `src/lib/cdc/functional-ir.test.ts` 5/5 PASS (SemanticIR valide/LLM injecté, CDC1+SemanticIR vides, sous-fonctions manquantes => needs_review, JSON invalide => unknown, normalisation dépendances/source).
- **Dettes** : `D-CDC-FUNCTIONAL-IR-NON-PROUVE` (Moyenne) ajoutée ; `D-CDC-FUNCTIONAL-IR-FILE-ONLY` (Basse) ajoutée.

## CDC Intelligence Engine — CDC-4 (2026-12-15)

- **Requirements Structuring (E.1-CDC-c)** : `src/lib/cdc/requirements-struct.ts` (types `RequirementsStructure` = exigences FR/PR/NFR atomiques numérotées + counts + unknowns + source + validation_status ; `buildRequirementsStructurePrompt`, `parseRequirementsStructure`, `buildRequirementsStructure`). Entrées = Semantic IR (CDC-1) + Functional IR (CDC-3) + CDC1. Garde LLM `acquireLlmGuard`/`hashKey`, pas d'invention.
- **Intégration** : `src/app/api/pcb/analyze/route.ts` (additif, après FunctionalIR) génère/persiste `data/pcb-cdc/<projectId>/requirements-structure.json` et expose `requirementsStructure`. Pas Prisma (A6 non validé), pas nouvel endpoint (A1 non validé).
- **Preuve runtime (code-path direct, CDC1 absent)** : `data/pcb-cdc/cmxcgfelq00002ofc4sty18if/requirements-structure.json` => status `incomplete`, counts 0/0/0, unknown explicite "CDC1 vide et IR incomplets..." (aucune exigence inventée).
- **Tests** : `src/lib/cdc/requirements-struct.test.ts` 5/5 PASS (FR/PR/NFR numérotées+traçabilité, CDC1/IR vides => incomplete+unknown, statuts to_define/needs_review normalisés, JSON invalide => unknown, renumérotation/filtrage).
- **Dettes** : `D-CDC-REQUIREMENTS-STRUCT-NON-PROUVE` (Moyenne) ajoutée ; `D-CDC-REQUIREMENTS-STRUCT-FILE-ONLY` (Basse) ajoutée.

## CDC Intelligence Engine — CDC-5 (2026-12-15)

- **Engineering Feasibility (E.1-CDC-d)** : `src/lib/cdc/feasibility.ts` (types `FeasibilityAnalysis` = assessments par exigence feasible yes/no/uncertain + constraints/limitations/recommendations + globalFeasibility + unknowns + validation_status ; `buildFeasibilityPrompt`, `parseFeasibilityAnalysis`, `buildFeasibilityAnalysis`). Entrées = RequirementsStructure (CDC-4) + SemanticIR + FunctionalIR. RAG `rag_spec` consulté (additif, non bloquant) ; garde LLM `acquireLlmGuard`/`hashKey` ; aucune valeur inventée.
- **Intégration** : `src/app/api/pcb/analyze/route.ts` (additif, après RequirementsStructure) génère/persiste `data/pcb-cdc/<projectId>/feasibility.json` et expose `feasibility`. Pas Prisma (A6 non validé), pas nouvel endpoint (A1 non validé).
- **Preuve runtime (code-path direct, CDC1 absent)** : `data/pcb-cdc/cmxcgfelq00002ofc4sty18if/feasibility.json` => status `incomplete`, global `unknown`, ragHitsCount 0 (early return car Requirements Structure vide), unknown explicite. Aucune évaluation inventée.
- **Preuve RAG directe (rag_spec)** : 5 hits (top 0.4761 PCB Design Rules — AtlasPCB ; 0.4636 PCB DFM Checklist ; 0.4539 manufacturing-export.md ; 0.4350 PCB Design Rules ; 0.4302 manufacturing-export.md). Non-duplication M3/M4 : `git diff --stat` vide sur `generate-nets/route.ts` et `design-engine.ts`.
- **Tests** : `src/lib/cdc/feasibility.test.ts` 5/5 PASS (assessments + RAG injecté, requirements vide => incomplete, no => infeasible, JSON invalide => unknown, feasible inconnu normalisé en uncertain).
- **Dettes** : `D-CDC-FEASIBILITY-NON-PROUVE` (Moyenne) ajoutée ; `D-CDC-FEASIBILITY-FILE-ONLY` (Basse) ajoutée.

## CDC Intelligence Engine — CDC-6 (2026-12-15)

- **Parameter Engineering (E.1-CDC-e)** : `src/lib/cdc/parameters.ts` (types `ParameterEngineering` = paramètres id/name/category/value/unit/min/max/tolerance/appliesTo/status/source/derivedFrom/validation_status + unknowns ; `buildParameterEngineeringPrompt`, `parseParameterEngineering`, `buildParameterEngineering`). Entrées = RequirementsStructure (CDC-4) + Feasibility (CDC-5) + SemanticIR + FunctionalIR. RAG `rag_spec` additif/non bloquant. Aucune valeur inventée (null/to_define/needs_review + unknowns).
- **Intégration** : `src/app/api/pcb/analyze/route.ts` (additif, après Feasibility) génère/persiste `data/pcb-cdc/<projectId>/parameters.json` et expose `parametersEngineering`. Pas Prisma (A6 non validé), pas nouvel endpoint (A1 non validé).
- **Preuve runtime (code-path direct, CDC1 absent)** : `data/pcb-cdc/cmxcgfelq00002ofc4sty18if/parameters.json` => status `incomplete`, count 0, ragHitsCount 0 (early return car IR/requirements vides), unknown explicite. Aucune valeur inventée.
- **Preuve RAG directe (rag_spec)** : 5 hits (top 0.6038 PCB DFM Checklist — AtlasPCB ; 0.5590 PCB Design Rules — AtlasPCB ; 0.5556 PCB Design Rules — AtlasPCB ; 0.5468 manufacturing-export.md ; 0.5324 PCB Design Rules — AtlasPCB). Non-duplication M3/M4 : `git diff --stat` vide sur `generate-nets/route.ts` et `design-engine.ts`.
- **Tests** : `src/lib/cdc/parameters.test.ts` 5/5 PASS (paramètre confirmé explicite conservé, sans valeur prouvée => null/to_define+unknown, CDC1/IR vides => incomplete+unknown, normalisation catégories/statuts, JSON invalide => unknown sans invention).
- **Dettes** : `D-CDC-PARAMETERS-NON-PROUVE` (Moyenne) ajoutée ; `D-CDC-PARAMETERS-FILE-ONLY` (Basse) ajoutée.

## CDC Intelligence Engine — CDC-7 (2026-12-15)

- **Constraint & Dependency (E.1-CDC-f)** : `src/lib/cdc/constraints.ts` (types `ConstraintDependency` = constraints + dependencies + unknowns + source + validation_status + ragHitsCount ; `buildConstraintDependencyPrompt`, `parseConstraintDependency`, `buildConstraintDependency`). Entrées = RequirementsStructure + ParameterEngineering + Feasibility + SemanticIR + FunctionalIR. RAG `rag_spec` additif/non bloquant. Aucune invention (unknown/needs_review).
- **Intégration** : `src/app/api/pcb/analyze/route.ts` (additif, après ParameterEngineering) génère/persiste `data/pcb-cdc/<projectId>/constraints.json` et expose `constraintsDependencies`. Pas Prisma (A6 non validé), pas nouvel endpoint (A1 non validé).
- **Preuve runtime (code-path direct, CDC1 absent)** : `data/pcb-cdc/cmxcgfelq00002ofc4sty18if/constraints.json` => status `incomplete`, constraints 0, dependencies 0, ragHitsCount 0 (early return), unknown explicite. Aucune invention.
- **Preuve RAG directe (rag_spec)** : 5 hits (top 0.6797 PCB Design Rules — AtlasPCB ; 0.6607 manufacturers.md ; 0.6472 en.DM00115714.pdf ; 0.6130 PCB DFM Checklist — AtlasPCB ; 0.6103 manufacturers.md). Non-duplication M3/M4 : `git diff --stat` vide sur `generate-nets/route.ts` et `design-engine.ts`.
- **Tests** : `src/lib/cdc/constraints.test.ts` 5/5 PASS (RAG injecté, entrées vides => incomplete, contrainte incomplète => needs_review+unknown, JSON invalide => unknown, normalisation dépendances).
- **Dettes** : `D-CDC-CONSTRAINTS-NON-PROUVE` (Moyenne) ajoutée ; `D-CDC-CONSTRAINTS-FILE-ONLY` (Basse) ajoutée.

## NET LOT 8-a/b — Documentation 4 dettes Basse (2026-12-15)

- **Périmètre docs uniquement** (pas de code). Dettes documentées (preuves existantes référencées), restent actives (Basse).
- `D-NET-COMPLETENESS-ISSUES` : 4 issues gate LOT 4 mesurées — pins non connectées variante `contraintes` = `U1.3`, `R3.2`, `D1.A`, `D1.K` (proposition exclut OUT/LED_A) ; `gate.ok=false`, `approve` refuse 422.
- `D-NET-CONFLICT-SCOPE` : `verifyIndependent()` évalue `proposal.metrics.conflictCount` (proposition) ; graphe LOT 3 contient 1 violation `PIN_MULTI_NET R3.2` exclue par la proposition `contraintes` => `conflict=pass` côté proposition, violation graphe documentée séparément.
- `D-NET-GATE-VS-STATUS` : `validated` (UI) != `gate.ok` (compilation). Cas LOT 4 : `contraintes` validée UI mais `gate.ok=false` (4 completeness issues), `approve` 422 (preuve `lot6a-runtime-proof.txt`).
- `D-NET-ERC-TODO` : 2 items ERC todo tracés — `DRC-002` clearance fabricant (JLCPCB/PCBWay, non vérifié runtime), `DRC-003` largeur piste/courant (IPC-2221/outils KiCad, non calculé runtime).
- **Statut** : 4 dettes annotées "Documentée en LOT 8-a/b — reste active (Basse) jusqu'à résolution ou décision d'acceptation explicite". Aucune dette soldée.

## RAG / Electrical Knowledge — Spécification (O3, 2026-12-15)

- **Spec rédigée** : `docs/roadmap/RAG_ELECTRICAL_KNOWLEDGE.md` (objectif, sources v8.40 référencées, format pin, pipeline RAG-ELK-LOT1..5, dépendances, risques, critères). Cible: débloquer `D-NET-PIN-DATA-ABSENT` (Haute) sans valeurs inventées.
- **Spec pont rédigée** : `docs/roadmap/PONT_APPROVISIONNEMENT.md` (5 couches Collecteur→Normaliseur→Enrichisseur→Routeur→Indexeur, 17 sources v8.40/ETAT_COURANT, tables Prisma cibles, scripts cibles, format règle structurée).
- **Dettes** : `D-RAG-ELK-SPEC-NON-EMIS` (Moyenne) ajoutée ; `D-RAG-PONT-NON-EMIS` (Moyenne) ajoutée. Aucune table Prisma créée (A6 non validé). Aucun endpoint créé (A1 non validé).


## RAG / Electrical Knowledge — RAG-ELK-LOT1 (2026-12-16)

- **Collecte datasheets locale (manifest hash/source)** : `src/lib/rag/electrical-knowledge.ts` (`collectDatasheetsLocal`, manifest `ref/source/hash/path/matchedBy/collectedAt` + `unknowns` explicites). Collecte locale uniquement (rag_data), **pas de téléchargement réseau**, pas de table Prisma (A6), pas de nouvel endpoint (A1).
- **Tests** : `src/lib/rag/electrical-knowledge.test.ts` 5/5 PASS (match NE555, unknowns explicites, hash déterministe, manifest vide, ref inconnue).
- **Preuve runtime (script direct, projet `cmxcgfelq00002ofc4sty18if`, refs U1/C1/C2/D1/LDO)** : U1 -> `spec_ne555-timer-datasheet-ti.cf9axu.md` (matchedBy ne555, hash sha256 tracé), LDO -> `spec_ams1117-ldo-regulator-datasheet.cfedwt.md` (matchedBy ams1117). C1/C2/D1 = unknowns explicites (aucune datasheet locale). Preuve: `docs/sessions/preuves/2026-12-15/RAG-ELK-LOT1/runtime.json`.
- **Dettes** : `D-RAG-ELK-LOT1-NON-PROUVE` (Moyenne), `D-RAG-ELK-LOT1-COLLECTE-LOCALE` (Basse). `D-NET-PIN-DATA-ABSENT` non close (LOT2 extraction requis).
- **Nomenclature** : "CDC-8" dans ETAT_COURANT = alias chantier Engineering Knowledge/RAG (pipeline RAG-ELK) ; spec exécutable = `RAG_ELECTRICAL_KNOWLEDGE.md`.

## RAG / Electrical Knowledge — RAG-ELK-LOT2 (2026-12-16)

- **Extraction structurée déterministe (pas de LLM)** : `src/lib/rag/electrical-knowledge-extract.ts` (`extractPinData`, `buildPinManifest`). Entrée: manifest LOT1 + datasheets locales. Sortie: candidats pin électriques JSON (pin_id, electrical_type, voltage/current limits, source_references, verification_status, notes).
- **Tests** : `src/lib/rag/electrical-knowledge-extract.test.ts` 5/5 PASS (NE555 extraction, AMS1117 extraction, ref sans datasheet => unknown, source_references si valeur non-null, agrégation mixte).
- **Preuve runtime (`cmxcgfelq00002ofc4sty18if`, U1/C1/C2/D1/LDO)** : U1 8 pins partial (VCC 4.5-16V, OUT 225mA max, needs_review, source_references tracées), LDO 3 pins partial (VIN max 18V, Iout max 1A, needs_review), C1/C2/D1 unknown (aucune datasheet locale). Preuve: `docs/sessions/preuves/2026-12-15/RAG-ELK-LOT2/runtime.json` (artefact data gitignored: `data/rag-electrical/cmxcgfelq00002ofc4sty18if/pins.json`).
- **Dettes** : `D-RAG-ELK-LOT2-NON-PROUVE` (Moyenne), `D-RAG-ELK-LOT2-EXTRACTION-DETERMINISTE` (Basse). `D-NET-PIN-DATA-ABSENT` partiellement résolu (reste actif).
- **Contraintes respectées** : A1/A6 non validés (pas endpoint/table), pas LLM, pas invention (null/needs_review + source_references).

## RAG / Electrical Knowledge — RAG-ELK-LOT3 (2026-12-16)

- **Validation/résolution conflits (déterministe, pas LLM)** : `src/lib/rag/electrical-knowledge-validate.ts` (`validatePinData`, `detectConflicts`, `buildValidationResult`). Règles R1 structure, R2 min<=max, R3 source obligatoire si valeur non-null, R4 conflit multi-sources => conserver les deux + needs_review.
- **Tests** : `src/lib/rag/electrical-knowledge-validate.test.ts` 6/6 PASS (R1-R4 + sans conflit + unknown).
- **Preuve runtime (`cmxcgfelq00002ofc4sty18if`)** : 11 pins validés, `needs_review=11`, `validated=0`, `unknown=0`, `conflicts=0`, `no_conflicts=true`, rules_applied R1-R4. C1/C2/D1 conservés comme unknown candidates (pas de pins). Preuve: `docs/sessions/preuves/2026-12-15/RAG-ELK-LOT3/runtime.json` (artefact gitignored `data/rag-electrical/cmxcgfelq00002ofc4sty18if/pins-validated.json`).
- **Dettes** : `D-RAG-ELK-LOT3-NON-PROUVE` (Moyenne), `D-RAG-ELK-LOT3-CONFLITS-NON-TESTES` (Basse). `D-NET-PIN-DATA-ABSENT` reste partiellement résolu/active.
- **Périmètre respecté** : pas intégration NET/M2 (LOT4), pas endpoint/table (A1/A6), pas LLM.
## CDC Intelligence Engine — CDC-2 (2026-12-15)

- **Branchement RAG M1/M2** : `searchRag('rag_cdc',...)` en M1 (`src/app/api/pcb/analyze/route.ts`, contexte injecté prompt, `ragCdcHits`) ; `searchRag('rag_spec',...)` en M2 (`src/app/api/pcb/requirements/compile/route.ts`, contexte injecté prompt global + delta, log RAG M2). Additif, non bloquant, budget/guard existant.
- **Preuve runtime directe searchRag** : rag_cdc 5 hits (top 0.5218, README.md) ; rag_spec 5 hits (top 0.7996, PCB DFM Checklist — AtlasPCB / PCB Design Rules — AtlasPCB / FABRICATION_SPEC.md).
- **Non-duplication** : `git diff --stat -- src/app/api/pcb/flux/generate-nets/route.ts src/lib/pcb/design/design-engine.ts` = vide (M3/M4 inchangés).
- **Tests** : `src/lib/cdc/cdc-rag-branch.test.ts` 5/5 PASS.
- **Dettes** : `D-RAG-M1-M2-NON-BRANCHE` soldée ; `D-CDC-RAG-M1-ABSENT` soldée ; `D-RAG-DUP` annotée respectée ; `D-CDC-RAG-NON-PROUVE` (Basse) ajoutée (preuve end-to-end route HTTP CDC1 réel non faite).
- **Limite** : CDC1 réel absent DB locale ; tests compile existants mockent `searchRag` (adaptation nécessaire) — 5 échecs préexistants/texte désaligné observés dans `compile/route.test.ts` (hors CDC-2), à tracer séparément.

## NET Intelligence Engine — CLOS (LOTS 1-6-c, 2026-12-15)

Bilan : 8 lots, 8 commits (`e5da1bd`, `63ac123`, `daf5c56`, `6049c32`, `461d1a3`, `c0ea196`, `2f326a4`, `c8bddf9`), 118 tests cumul verts (dernier run), 13 dettes soldées, 12 dettes NET actives. Détail et limites : voir `docs/etat/ETAT_COURANT.md` (section "Chantier NET Intelligence Engine — CLOS").

## NET Intelligence Engine — LOT 1 (2026-12-15)

Section dédiée au chantier NET (CDC v1.1, 5 lots séquentiels). Décisions : `(do)`, `(dp)` Phase E ; 9 contradictions du plan tracées dans `DETTES.md` (commit `e963a55`).

| Lot | Étapes | Statut | Preuve | Dettes |
|---|---|---|---|---|
| **LOT 1 v2** | E.3-a (graphe pin-level), E.3-k (Pin Intelligence) | ✅ **clos code + runtime API** | `placement-graph.json` : 8 components / 22 pins / 7 nets / 4 constraints ; 7 tests `graph.test.ts` verts ; 89 tests MGF+NET verts ; typecheck/lint OK | `D-NET-GRAPH-NON-PROUVE`, `D-NET-PIN-NON-PROUVE` (créées) ; `D-NET-PIN-DATA-ABSENT` maintenue (Haute) |
| **LOT 2 v2** | E.3-n (integration), E.3-f (compatibilité) | ✅ **clos code + runtime API** | `NormalizedElectricalProject` (8 components / 7 nets / 3 sources), `DataQualityReport` (conflicts=1, unknownFields=45, completeness=46,3 %), `MissingInformationReport` (45 items), rapport compatibilité U1/LED/LDO `needs_review` ; 7 tests `lot2.test.ts` verts ; 96 tests verts ; typecheck/lint OK | `D-NET-COMPAT-NON-PROUVE`, `D-NET-CONFLICT-NON-PROUVE`, `D-NET-COMPAT-NEEDS-REVIEW`, `D-NET-PROJECTCONTEXT-ABSENT`, `D-NET-GRAPH-FILE-ONLY` (créées) |
| **LOT 3 v2** | E.3-m (inférence), E.3-h (contraintes), E.3-l (power) | ✅ **clos code + runtime API** | 7 candidats justifiés (Evidence graph+RAG), 8 hits `searchRag`, garde `pcb:infer:fm0nkq`, 1 violation `PIN_MULTI_NET` (R3.2), ERC `pass=5 fail=0 todo=2`, power `VCC_5V`/`GND` + `needs_review`, 7 tests `lot3.test.ts`, 103 tests verts, typecheck/lint OK | `D-NET-VALID-NON-PROUVE`, `D-NET-LED-PIN-MAPPING`, `D-NET-LDO-ABSENT-GRAPH`, `D-NET-INFERENCE-NON-PROUVE` (créées) |
| **LOT 4 v2** | E.3-p, E.3-q, E.3-r, E.3-i, E.3-j | ✅ **clos code + runtime API** | 4 propositions (A minimal / B simplicité rejetée R3.2 / C contraintes validée / D routage rejetée), 10 contrôles indépendants, 2 ERC todo documentés, découplage 21,63 mm tracé, compilation fidèle (`added=0/lost=0`), 10 tests `lot4.test.ts`, 113 tests verts, typecheck/lint OK | `D-NET-PROPOSALS-NON-PROUVE`, `D-NET-VERIF-NON-PROUVE`, `D-NET-ERC-TODO`, `D-NET-DECOUPLING-DISTANCE`, `D-NET-INFERENCE-LLM-NON-PROUVE` (créées/annotées) |
| **LOT 5 v2** | E.3-u-bis, E.3-u, E.3-t, E.3-s | ✅ **clos code + tests/benchmark** | test direct `validateLlmNetlist` (2 tests PASS), benchmark 7 circuits (7/7 PASS, rapport `data/net-benchmark/report.json`), refactoring logique `src/lib/net/generation.ts` + `index.ts` (exports existants préservés), optimisation heuristique `optimizeNetlist()` avant/après mesuré, 118 tests cumul verts, typecheck/lint OK | `D-NET-OPTIM-NON-PROUVE`, `D-NET-GATE-VS-STATUS`, `D-NET-COMPLETENESS-ISSUES`, `D-NET-CONFLICT-SCOPE`, `D-NET-UI-NON-MONTEE` (créées) ; `D-LLM-NETLIST-VALIDATION-NON-PROUVEE` + `D-NET-VALIDATION-TEST-NON-PROUVE` soldées |
| **LOT 6-a** | UI décision montée + preuve runtime | ✅ **clos code + preuve HTML/runtime** | page admin `src/app/admin/pcb/[id]/net-proposals/page.tsx` (Server Component, `proposal-store.ts`, pas d'endpoint), rendu HTML persisté `docs/sessions/preuves/2026-12-15/lot6a-net-decision-panel.html` (3 niveaux + 4 propositions), preuve runtime route-logic `lot6a-runtime-proof.txt` (approve contraintes => gate.ok=false/HTTP 422, reject minimal => 200) | `D-NET-UI-NON-MONTEE`, `D-NET-PROPOSALS-NON-PROUVE`, `D-NET-VERIF-NON-PROUVE` soldées ; `D-NET-GATE-VS-STATUS` annotée ; `D-NET-UI-CAPTURE-NON-BROWSER` ajoutée |
| **LOT 6-b** | Preuve runtime UI graphe/Pin/compat/conflits/validation/inférence | ✅ **clos code + preuve HTML/runtime** | page diagnostics `.../net-proposals/diagnostics/page.tsx` (Server Component, pas d'endpoint), preuve HTML `docs/sessions/preuves/2026-12-15/lot6b-net-diagnostics.html` (components=8 pins=22 nets=7 constraints=4, U1 8 pins/C1 2 pins needs_review, compat needs_review, PIN_MULTI_NET R3.2, 7 candidats graph+rag, INFER_SOURCE=graph, guard pcb:infer:fm0nkq) | `D-NET-GRAPH-NON-PROUVE`, `D-NET-PIN-NON-PROUVE`, `D-NET-COMPAT-NON-PROUVE`, `D-NET-CONFLICT-NON-PROUVE`, `D-NET-VALID-NON-PROUVE`, `D-NET-INFERENCE-NON-PROUVE` soldées ; `D-NET-INFERENCE-LLM-NON-PROUVE`, `D-NET-PIN-DATA-ABSENT`, `D-NET-UI-CAPTURE-NON-BROWSER` annotées reste actives |
| **LOT 6-c** | Preuve runtime UI optimisation | ✅ **clos code + preuve HTML/runtime** | section optimisation dans `diagnostics/page.tsx`, preuve HTML `docs/sessions/preuves/2026-12-15/lot6c-net-optimization.html` (before 5/7/1/2 -> after 2/5/0/0, merge:GND+drop, method=heuristic-local, contrainte dure non-fusion inter-nets) | `D-NET-OPTIM-NON-PROUVE` soldée ; `D-NET-UI-CAPTURE-NON-BROWSER`, `D-NET-PIN-DATA-ABSENT`, `D-NET-INFERENCE-LLM-NON-PROUVE` annotées reste actives |
| LOT 5 | E.3-u, E.3-t, E.3-s | ⏳ à émettre | — | `D-NET-VALIDATION-TEST-NON-PROUVE` |

**LOT 1 — détail :**
- `src/lib/net/graph.ts` = **source unique** du graphe (Component / Pin / Net / NetConstraint) ; `validation_status = needs_review` et champs électriques `null` tant que la donnée n'existe pas (aucune valeur inventée).
- `src/lib/pcb/nets-generation.ts` **importe** `graph.ts` et attache `graph` au résultat (`withGraph`) — pas de duplication.
- `src/lib/net/graph-input.ts` charge DESIGN1 + `placement-state.json` + `nets-*.json` + `CdcDocument.projectContextJson`.
- Numéros de broches réels issus des empreintes KiCad installées (`C:/Program Files/KiCad/10.0/share/kicad/footprints`) : U1/DIP-8 = 8 pins, C1/C_Disc = 2 pins.
- RAG : 5 hits (dont `NE555 Timer Datasheet (TI)`) → `source_references = ['rag_spec']`, mais tensions/courants restent `needs_review` (donnée non extraite). `projectContext` absent (0 `cdc_documents`) → tracé dans `unknowns`.
- Correctifs intégrés : E.2 retiré des prérequis, `graph.ts` source unique, `null` + `needs_review` avant enrichissement, A1-A7 non mentionnés comme validés.

**LOT 2 — détail :**
- `src/lib/net/integration.ts` / `integrateProject()` : fusion Source A (`placement-graph.json`) + Source B (DESIGN1 specSummary/netlist/rules) + Source C (`ProjectContext`) absente → fallback DESIGN1 seul. Connexions A conservées telles quelles, conflits **rapportés** (`resolution: 'reported'`), jamais appliqués (CDC §2.1).
- `src/lib/net/compatibility.ts` / `checkElectricalCompatibility()` : déterministe, aucun LLM ; si `voltage_limits`/`current_limits` sont `null`, verdict `needs_review` — **aucune tension 3.3V/5V inventée** (`D-NET-PIN-DATA-ABSENT` maintenue).
- Runtime : 1 conflit réel détecté (`PIN_MULTI_NET` sur `R3.2`, nets `OUT` + `LED_A`) ; 45 champs manquants ; complétude 46,3 % ; U1 (8 pins), D1 (2 pins non rattachées), LDO (absent) tous `needs_review`.
- Écart observé : les broches D1 issues du `.kicad_mod` sont numériques (`1`, `2`) alors que DESIGN1 utilise `D1.K` / `D1.A` → non rattachées, tracé `needs_review`.

**LOT 3 — détail :**
- `src/lib/net/inference.ts` / `inferConnections()` : `searchRag` (rag_spec + rag_cdc), garde `acquireLlmGuard`/`hashKey`, candidats issus du graphe conservés tels quels (jamais écrasés par le LLM), Evidence par candidat. `generate-nets/route.ts:86` **inchangé** (pas de double appel).
- `src/lib/net/constraint-validator.ts` / `validateConstraints()` : `POWER_GROUND_SHORT`, `OUTPUT_OUTPUT`, `UNKNOWN_REF`, `PIN_MULTI_NET` ; ERC via `buildDrcErc` (exporté de `design-engine.ts`) — **aucun appel kct/kicad-cli** (A4 retiré).
- `src/lib/net/power.ts` / `checkPowerGround()` : réutilise `ensurePowerNets`, VCC/GND identifiés, `needs_review` si tensions absentes ; mesure C2↔U1 = 21,63 mm (> 5 mm, règle DESIGN1) tracée.
- Runtime : 7 candidats (VCC_5V, GND, TRIG_THRESH, DISCH, OUT, LED_A, CTRL), 8 hits RAG, 1 violation réelle `PIN_MULTI_NET` sur R3.2 (OUT + LED_A), ERC `pass=5 / fail=0 / todo=2`, power `needs_review`. LLM indisponible au run → `source=graph`, candidats valides par Evidence.
- `needs_review` tracés : `led_pin_mapping` (D1.K/A vs 1/2), `ldo_absent` (LDO absent du graphe), `voltage_absent`.
- `D-RAG-M1-M2-NON-BRANCHE` reste **active** (pas de fausse solde) ; A3/A5 utilisés sans être présentés comme validés.

**LOT 4 — détail :**
- `src/lib/net/proposals.ts` / `generateProposals()` : 4 variantes déterministes issues des 7 candidats LOT 3. A minimal (`a_examiner`), B simplicité (`rejected`, R3.2 multi-net), C contraintes (`validated`), D routage (`rejected`). `groupByStatus()` alimente l'UI 3 niveaux.
- `src/lib/net/verification.ts` / `verifyIndependent()` : 10 contrôles (Pin, Electrical, Power, Signal, Connectivity, Conflict, Completeness, Traceability, ERC, Netlist), aucun LLM. 2 items ERC todo documentés (`DRC-002`, `DRC-003`), découplage 21,63 mm tracé comme écart MGF.
- `src/lib/net/compiler.ts` / `compileNetlist()` + `persistCompiled()` : compilation fidèle vers `data/pcb-flux/<pid>/nets-*.json` (format existant), gate R1 étendu (complétude + compatibilité + contraintes + traçabilité). Aucune nouvelle table Prisma (A6 non validé). `fidelity={added:0,lost:0}` ; `gate.ok=false` documenté (4 issues de complétude) → la route `approve` refuse à juste titre une proposition non prête.
- Routes `POST /api/pcb/flux/proposals/[id]/approve` et `/reject` (2 routes, pas 12) + `src/components/pcb/NetDecisionPanel.tsx` (3 niveaux, preuves, limites, boutons).
- Runtime : `LEVELS` = 1 validée / 1 à examiner / 2 rejetées ; netlist compilée `nets-1797364897451-c51924.json` ; `gate.completenessIssues=4` documenté, pas masqué.
- A1/A6 non présentés comme validés ; `D-NET-INFERENCE-LLM-NON-PROUVE` annotée « reste active ».

**LOT 5 — détail :**
- E.3-u-bis (prérequis preuve) : `src/lib/net/validate-llm-netlist.test.ts` appelle directement `validateLlmNetlist` (design-engine.ts:221). Cas valide => `{ok:true}`. Cas invalide => `missing_power_or_gnd` et `unknown_pin_refs`. 2 tests PASS. Dettes soldées : `D-LLM-NETLIST-VALIDATION-NON-PROUVEE`, `D-NET-VALIDATION-TEST-NON-PROUVE`.
- E.3-u benchmark : 7 fixtures JSON (`src/lib/net/fixtures/01..07`) + `src/lib/net/benchmark.test.ts`. Rapport brut `data/net-benchmark/report.json` : total=7 passed=7 failed=0, exactitude=1, conflitsDetectes=1, connexionsManquantesDetectees=2, connexionsIncorrectes=1, netsJustifies=7, tempsMsTotal=3. Circuits : i2c, régulateur, uart, bus partagé (valides) ; broche incompatible (DUPLICATE_PIN), alim manquante (NO_POWER), GND manquant (NO_GND) détectés.
- E.3-t refactoring logique : `src/lib/net/generation.ts` (frontière module, ré-export des fonctions existantes sans duplication) + `src/lib/net/index.ts` (barrel modules). `nets-generation.ts` non cassé (exports existants préservés).
- E.3-s optimisation : `src/lib/net/optimizer.ts` + `optimizer.test.ts`. Heuristique locale (pas d'appel kct/pyplacer dans ce run). Avant/après mesuré : netCount 5->2, pinCount 7->5, duplicatePins 1->0, emptyNets 2->0 ; actions `merge:GND, drop:net-sans-nom, drop:SIG:sans-pins`. Contrainte dure : pas de fusion inter-nets de noms différents.
- Notes tracées : `D-NET-GATE-VS-STATUS` (validated UI != gate.ok compilation), `D-NET-COMPLETENESS-ISSUES` (4 pins non connectées dans proposition contraintes : U1.3,R3.2,D1.A,D1.K), `D-NET-CONFLICT-SCOPE` (contrôle conflict = proposition ; violation graphe R3.2 documentée séparément), `D-NET-UI-NON-MONTEE` (composant non monté).
## RAG-ELK-LOT4 — Enrichissement pin (intégration pipeline NET/M2, additif) (2026-12-16)

- **Statut :** clos (code + tests + preuve runtime)
- **Périmètre :** intégration additive déterministe (pas LLM), pas nouvel endpoint (A1), pas table Prisma (A6), pas duplication `searchRag`.
- **Livrables :** `src/lib/rag/electrical-knowledge-integrate.ts` (`loadValidatedPins`, `enrichNetPins`, `enrichNetlist`) ; intégration additive `src/lib/pcb/design/design-engine.ts` (champ `pinDetails` optionnel sur nets) ; `src/lib/rag/electrical-knowledge-integrate.test.ts` (6 tests).
- **Preuve runtime (`cmxcgfelq00002ofc4sty18if`) :** U1 enrichi `needs_review` (ex. U1.8 VCC 4.5-16V, source TI datasheet) ; C1/C2/D1 `electrical:null` + unknown explicite. Summary: nets=7 pins=23 enriched=8 unknown=15 needs_review=8.
- **Preuve :** `docs/sessions/preuves/2026-12-15/RAG-ELK-LOT4/runtime.json`.
- **Non-régression :** 81 files / 779 tests PASS (`src/lib/pcb src/app/api/pcb src/lib/rag`) ; typecheck EXIT 0.
- **Dettes :** `D-RAG-ELK-LOT4-NON-PROUVE` (Moyenne, Active) ; `D-RAG-ELK-LOT4-INTEGRATION-ADDITIVE` (Basse, Active). `D-NET-PIN-DATA-ABSENT` reste partiellement résolu (non close).
- **Suite :** RAG-ELK-LOT5 (preuve circuit réel) si spec confirmée / arbitrage coordinateur.
## RAG-ELK-LOT5 — Preuve circuit réel (consolidation U1/C1/C2/D1) (2026-12-16)

- **Statut :** clos (preuve consolidée)
- **Périmètre :** consolidation déterministe des artefacts LOT1-LOT4. Pas de nouvel endpoint (A1), pas de table Prisma (A6), pas de LLM, pas de téléchargement réseau, pas de duplication `searchRag`.
- **Projet test :** `cmxcgfelq00002ofc4sty18if`.
- **Livrables preuve :** `docs/sessions/preuves/2026-12-15/RAG-ELK-LOT5/runtime.json` (consolidation), `state-snapshot.json` (placement-state + pins/pins-validated), `RAPPORT.md`.
- **Résultat :** U1 8 pins `needs_review` avec `source_references` TI NE555 ; LDO 3 pins `needs_review` avec source AMS1117 ; C1/C2/D1 `unknown` explicite (aucune datasheet locale). C2 inclus explicitement (alignement §5/§9). Aucune invention.
- **Non-régression :** 81 files / 779 tests PASS (`src/lib/pcb src/app/api/pcb src/lib/rag`) ; typecheck EXIT 0.
- **Dettes :** `D-RAG-ELK-LOT5-NON-PROUVE` (Moyenne, Active) ; `D-RAG-ELK-LOT5-PREUVE-CONSOLIDEE` (Basse, Active). `D-NET-PIN-DATA-ABSENT` reste partiellement résolu (non close).
- **Pipeline RAG-ELK : LOT1-LOT5 clos** (dernier lot = LOT5). Suite à arbitrer (collecte datasheets C1/C2/D1 / vérification valeurs / autre chantier).

## MGF — Découplage C2-U1 clarification (2026-12-16)

- **Statut :** clos (docs)
- **Décision :** runtime fait foi (pin-à-pin). Contrainte E.1 satisfaite (C2.1-U1.8 = 3.606mm <= 5mm, preuve V2). DESIGN1 source = état initial figé (conception initiale, centre-à-centre 21.63mm, non mis à jour).
- **Dettes closes :** `D-MGF-DECOUPLING-DISTANCE` (Moyenne), `D-MGF-DECOUPLING-REFERENTIEL-AMBIGU` (Basse).
- **Preuves :** `docs/sessions/preuves/2026-12-15/MGF-DECOUPLING-DISTANCE-SPEC/RAPPORT.md`, preuve runtime V2/diag cascade.

## CDC Intelligence Engine — CDC-9 (2026-12-16)

- **Statut :** implémenté (code + tests + preuve script direct)
- **Objet :** Specification Verification (E.1-CDC-h) — vérifier la cohérence et la complétude de SPEC1 (spécification technique) avant la conception (DESIGN1).
- **Entrées :** SPEC1 + CDC2 + RequirementsStructure + SemanticIR + FunctionalIR + Feasibility + ParameterEngineering + ConstraintDependency + RAG.
- **Sorties :** `SpecificationVerification` (`checks`, `globalOk`, `unknowns`, `validation_status`) — checks : complétude (champs requis), cohérence (contradictions déterministes), traçabilité (spec → CDC2, heuristique), contexte CDC amont.
- **Fichier :** `src/lib/cdc/spec-verification.ts` + test.
- **Intégration :** `analyze/route.ts` (après CDC-7) — additif, non bloquant.
- **Persistance :** `data/pcb-cdc/<projectId>/spec-verification.json` (file-only, A6 non validé).
- **Preuve :** 5 tests PASS (`spec-verification.test.ts`) ; runtime script direct `cmxcgfelq00002ofc4sty18if` (SPEC1 vide/CDC1 absent => `incomplete`, unknown explicite) `docs/sessions/preuves/2026-12-15/CDC-9/runtime.json`.
- **Non-régression :** CDC 8 files/41 tests PASS ; MGF+API+RAG 83 files/784 tests PASS ; typecheck EXIT 0.
- **Dettes :** `D-CDC-SPEC-VERIFICATION-NON-PROUVE` (Moyenne), `D-CDC-SPEC-VERIFICATION-FILE-ONLY` (Basse).
- **Commit :** `feat(cdc): CDC-9 - Specification Verification (E.1-CDC-h)`.

## CDC Intelligence Engine — CDC-10 (2026-12-16)

- **Statut :** implémenté (code + tests + preuve script direct)
- **Objet :** Boucle de réparation (E.1-CDC-i) — quand la vérification (CDC-9) détecte des problèmes (`globalOk: false`), proposer des corrections (réparation) pour SPEC1/CDC2.
- **Entrées :** `SpecificationVerification` (CDC-9) + SPEC1 + CDC2 (+ contexte CDC amont disponible côté route) + RAG hits count.
- **Sorties :** `RepairProposal` (`proposals`, `globalRepairable`, `unknowns`, `validation_status`) — propositions de correction (champ, valeur actuelle, valeur proposée, raison, source, severity).
- **Fichier :** `src/lib/cdc/spec-repair.ts` + test.
- **Intégration :** `analyze/route.ts` (après CDC-9) — additif, non bloquant.
- **Persistance :** `data/pcb-cdc/<projectId>/spec-repair.json` (file-only, A6 non validé).
- **Preuve :** 5 tests PASS (`spec-repair.test.ts`) ; runtime script direct `cmxcgfelq00002ofc4sty18if` (SPEC1 vide/CDC1 absent => `incomplete`, `globalRepairable:false`, unknowns explicites) `docs/sessions/preuves/2026-12-15/CDC-10/runtime.json`.
- **Non-régression :** CDC 9 files/46 tests PASS ; MGF+API+RAG 83 files/784 tests PASS ; typecheck EXIT 0.
- **Dettes :** `D-CDC-SPEC-REPAIR-NON-PROUVE` (Moyenne), `D-CDC-SPEC-REPAIR-FILE-ONLY` (Basse).
- **Commit :** `feat(cdc): CDC-10 - Boucle de réparation (E.1-CDC-i)`.

## CDC Intelligence Engine — CDC-11 (2026-12-16)

- **Statut :** implémenté (code + tests + preuve script direct)
- **Objet :** Specification Compilation (E.1-CDC-j) — compiler SPEC1 en un format exploitable par la conception (DESIGN1) : agrégation des IR (Semantic, Functional, Requirements, Feasibility, Parameters, Constraints, RAG) en une spécification compilée.
- **Entrées :** SPEC1 + CDC2 + RequirementsStructure + SemanticIR + FunctionalIR + Feasibility + ParameterEngineering + ConstraintDependency + SpecificationVerification (CDC-9) + RepairProposal (CDC-10) + RAG.
- **Sorties :** `CompiledSpecification` (`sections`, `globalReady`, `unknowns`, `validation_status`) — sections : electrical, functional, mechanical, constraints, parameters, verification, repair.
- **Fichier :** `src/lib/cdc/spec-compilation.ts` + test.
- **Intégration :** `analyze/route.ts` (après CDC-10) — additif, non bloquant.
- **Persistance :** `data/pcb-cdc/<projectId>/spec-compilation.json` (file-only, A6 non validé).
- **Preuve :** 5 tests PASS (`spec-compilation.test.ts`) ; runtime script direct `cmxcgfelq00002ofc4sty18if` (SPEC1 vide/CDC1 absent => `incomplete`, `globalReady:false`, sections manquantes + unknown explicite) `docs/sessions/preuves/2026-12-15/CDC-11/runtime.json`.
- **Non-régression :** CDC 10 files/51 tests PASS ; MGF+API+RAG 83 files/784 tests PASS ; typecheck EXIT 0.
- **Dettes :** `D-CDC-SPEC-COMPILATION-NON-PROUVE` (Moyenne), `D-CDC-SPEC-COMPILATION-FILE-ONLY` (Basse).
- **Commit :** `feat(cdc): CDC-11 - Specification Compilation (E.1-CDC-j)`.

## CDC Intelligence Engine — CDC-12 (2026-12-16)

- **Statut :** implémenté (code + tests + preuve script direct)
- **Objet :** Système de clarification (E.1-CDC-k) — générer des questions de clarification pour l'utilisateur quand des ambiguïtés/unknowns sont détectés dans CDC2/SPEC1 (points flous, absents, contradictoires).
- **Entrées :** CDC2 + SPEC1 + RequirementsStructure + SemanticIR + FunctionalIR + Feasibility + ParameterEngineering + ConstraintDependency + SpecificationVerification (CDC-9) + RepairProposal (CDC-10) + CompiledSpecification (CDC-11) + RAG.
- **Sorties :** `ClarificationQuestions` (`questions`, `globalBlocking`, `unknowns`, `validation_status`) — questions : id, target (champ CDC2/SPEC1), question, options, blocking (oui/non), source.
- **Fichier :** `src/lib/cdc/clarification.ts` + test.
- **Intégration :** `analyze/route.ts` (après CDC-11) — additif, non bloquant.
- **Persistance :** `data/pcb-cdc/<projectId>/clarification.json` (file-only, A6 non validé).
- **Preuve :** 6 tests PASS (`clarification.test.ts`) ; runtime script direct `cmxcgfelq00002ofc4sty18if` (CDC2/SPEC1 vides => `incomplete`, `globalBlocking:true`, unknown explicite) `docs/sessions/preuves/2026-12-15/CDC-12/runtime.json`.
- **Non-régression :** CDC 11 files/57 tests PASS ; MGF+API+RAG 83 files/784 tests PASS ; typecheck EXIT 0.
- **Dettes :** `D-CDC-CLARIFICATION-NON-PROUVE` (Moyenne), `D-CDC-CLARIFICATION-FILE-ONLY` (Basse).
- **Commit :** `feat(cdc): CDC-12 - Système de clarification (E.1-CDC-k)`.

## CDC Intelligence Engine — CDC-13 (2026-12-16)

- **Statut :** implémenté (code + tests + preuve script direct) — **dernier lot du plan CDC (CDC-1 à CDC-13) : chantier CDC clos (code/spec/tests/preuves locales).**
- **Objet :** Traçabilité CDC1↔CDC2↔SPEC1 (E.1-CDC-l) — matrice de traçabilité montrant, pour chaque élément de SPEC1, sa source dans CDC2, et pour chaque élément de CDC2, sa source dans CDC1.
- **Entrées :** CDC1 + CDC2 + SPEC1 + RequirementsStructure + SemanticIR + FunctionalIR + Feasibility + ParameterEngineering + ConstraintDependency + SpecificationVerification (CDC-9) + RepairProposal (CDC-10) + CompiledSpecification (CDC-11) + ClarificationQuestions (CDC-12) + RAG.
- **Sorties :** `TraceabilityMatrix` (`entries`, `coverage`, `gaps`, `unknowns`, `validation_status`) — entries : `{specElement, cdc2Source, cdc1Source, chain}` ; `coverage` : % d'éléments tracés ; `gaps` : éléments sans source.
- **Fichier :** `src/lib/cdc/traceability.ts` + test.
- **Intégration :** `analyze/route.ts` (après CDC-12) — additif, non bloquant.
- **Persistance :** `data/pcb-cdc/<projectId>/traceability.json` (file-only, A6 non validé).
- **Preuve :** 5 tests PASS (`traceability.test.ts`) ; runtime script direct `cmxcgfelq00002ofc4sty18if` (CDC1/CDC2/SPEC1 vides => `incomplete`, `coverage:0`, unknowns explicites) `docs/sessions/preuves/2026-12-15/CDC-13/runtime.json`.
- **Non-régression :** CDC 12 files/62 tests PASS ; MGF+API+RAG 83 files/784 tests PASS ; typecheck EXIT 0.
- **Dettes :** `D-CDC-TRACEABILITY-NON-PROUVE` (Moyenne), `D-CDC-TRACEABILITY-FILE-ONLY` (Basse).
- **Commit :** `feat(cdc): CDC-13 - Traçabilité CDC1↔CDC2↔SPEC1 (E.1-CDC-l)`.
- **Note :** CDC-13 est le **dernier lot du plan CDC** (CDC-1 à CDC-13). Chantier CDC clos (spec+code+tests+preuves locales). Restent dettes de preuve HTTP/UI sur CDC1 réel et file-only (A6 non validé).
