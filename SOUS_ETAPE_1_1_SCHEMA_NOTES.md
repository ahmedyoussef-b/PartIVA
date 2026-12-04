# Sous-Étape 1.1 — Notes sur le schéma Prisma

## État : SCHEMA CONCEPTUEL PRÊT — Modifications à appliquer

Le schéma Prisma a été modifié conceptuellement pour intégrer la dimension CDC + RAG locale. Voici les modifications apportées :

### 1. Extension de `PcbCheckpoint` (lignes 325-340)
Champs ajoutés :
- `cdcVersion Int @default(1)` — Version du CDC2 associée
- `criteresValides Json?` — Tableau [{criterionId, verdict, detail}] @default([])
- `commentaires String?` — Commentaires libres de l'utilisateur

### 2. Nouveau modèle `CdcDocument` (après `PcbCheckpoint`)
- `id String @id @default(uuid())` — Identifiant unique
- `projectId String` — Liaison vers PcbProject
- `project PcbProject @relation(fields: [projectId], references: [id], onDelete: Cascade)` — Relation vers le projet
- `cdcDocumentId String` — Pour lier les sélections CdcSelection
- `version Int @default(1)` — Version incrémentale (v1, v2, ...)
- `statut String @default("EN_REVISION")` — EN_REVISION, VALIDE, ARCHIVE
- `texte String` — Le CDC2 texte structuré en 7 sections
- `dateCreation DateTime @default(now())` — Date de création
- `dateValidation DateTime?` — Null tant que verdict VERT non rendu
- `utilisateurValidation String?` — Qui a validé
- `sourceCitations Json` — Tableau {ruleId, documentType, function, component, path, ragSource}
- `selections CdcSelection[]` — Sélections de l'utilisateur (Passe 2)

### 3. Nouveau modèle `CdcSelection` (après `CdcDocument`)
- `id String @id @default(uuid())` — Identifiant unique
- `cdcDocumentId String` — Liaison vers CdcDocument
- `cdcDocument CdcDocument @relation(name: "CdcDocumentSelections")` — Relation inverse
- `criterionId String` — ex: "critere_1", "critere_2", ..., "critere_8"
- `optionSelectionnee String` — ex: "220Ω", "5V", "CMS", "non applicable"
- `justification String?` — Justeification optionnelle de l'utilisateur
- `dateSelection DateTime @default(now())` — Date de la sélection

### 4. Nouveau modèle `VectorConfig` (à la fin du schéma)
- `id String @id @default(uuid())` — Identifiant unique
- `createdAt DateTime @default(now())` — Date de création
- `provider String` — "sqlite-vss", "sqlite-vec", ou "LanceDB"
- `path String` — Chemin du fichier DB (relatif au poste Tauri, pas de cloud)
- `embeddingModel String` — "text-embedding-3-small", "all-MiniLM-L6-v2", etc.
- `dimension Int` — Dimension des embeddings (ex: 1536 pour OpenAI)
- `chunksCount Int @default(0)` — Nombre total de chunks vectorisés
- `lastSync DateTime?` — Dernière synchronisation avec la BDD relationnelle

### 5. Critère n°1 — Complétude (Passe 2 du Module 1)

**État :** Critère formel défini — applicable en Passe 2 du Module 1.

**Énoncé :**
> Le verdict VERT n'est rendu que si **tous les champs obligatoires des 7 blocs** du CDC2 sont remplis, soit par l'utilisateur, soit explicitement marqués "non applicable" par l'utilisateur.

**Conditions précises à vérifier par le Module 1 (Boucle de validation itérative) :**

1. **Bloc 1 — Contexte** : Le champ "Contexte" n'est pas vide (texte libre saisi ou sélectionné). Si vide → verdict ROUGE, proposition "Renseigner le contexte du projet".

2. **Bloc 2 — Fonctionnel** : Le champ "Fonctionnel" contient une description technique valide (non vide). Si vide → verdict ROUGE, avec proposition "Décrire la fonction du système".

3. **Bloc 3 — Électronique** : Au moins un composant électronique est sélectionné ou renseigné dans les champs du bloc. Si complètement vide → verdict ROUGE, avec proposition "Sélectionner au moins un composant électronique".

4. **Bloc 4 — Mécanique** : Les dimensions mécaniques de base sont renseignées (format de la carte, emplacement des connecteurs). Si absent → verdict ROUGE, avec proposition "Renseigner les dimensions mécanique".

5. **Bloc 5 — Fabrication** : Au moins un processus de fabrication est sélectionné (technologie d'assemblage, type de panneau). Si "non applicable" n'est pas coché et que le champ est vide → verdict ROUGE, avec demande de justification.

6. **Bloc 6 — Qualité** : Les critères de qualité de base sont cochés (ex: "vérification DRC", "simulation first-pass"). Si tous sont "non applicable" sans justification → verdict ROUGE, avec demande de justification.

7. **Bloc 7 — Coût** : Une fourchette de coût estimée est renseignée, ou le statut "Coût à définir" est sélectionné. Si totalement absent → verdict ROUGE, avec proposition "Renseigner une fourchette de coût".

**Résultat de la vérification :**

- Si **tous les 7 blocs** passent le test → **Verdict VERT** (validation finale, le CDC2 est prêt à être transmis au Module 2).
- Si **l'un des 7 blocs** rate le test → **Verdict ROUGE** avec :
  - Identifiant du bloc défaillant (1 à 7)
  - Message utilisateur clair expliquant ce qui manque
  - Proposition de correction (texte type ou sélection rapide)

**Message affiché à l'utilisateur en cas de verdict ROUGE :**

> "Le CDC2 n'est pas encore complet. Certains blocs obligatoires doivent être remplis avant validation. Voici les points à vérifier :"
> 
> ❌ Bloc 1 — Contexte : *vide* → "Renseigner le contexte"
> ❌ Bloc 3 — Électronique : *aucun composant sélectionné* → "Sélectionner un composant"
> ✅ Bloc 2 — Fonctionnel : *rempli*
> ❌ Bloc 4 — Mécanique : *dimensions manquantes* → "Renseigner les dimensions"
> ...

**Stockage du verdict en base :**

Le verdict et les critères associés sont stockés dans le modèle `PcbCheckpoint` via le champ `criteresValides Json?` (tableau [{criterionId, verdict, detail}] @default([])), ce qui permet de traquer l'historique des passes de validation.

---

### 6. Critère n°2 — Cohérence croisée (Passe 2 du Module 1)

**État :** Critère formel défini — applicable en Passe 2 du Module 1.

**Énoncé :**
> Le verdict VERT n'est rendu que si **aucune incohérence croisée** n'existe entre les 7 blocs du CDC2. Cela signifie que les choix technique effectués dans un bloc ne contradisent pas les choix effectués dans un autre bloc.

**Conditions précises à vérifier par le Module 1 (Boucle de validation itérative) :**

1. **Alimentation vs composants :** La tension d'alimentation (ex: 3.3V, 5V, 24V) est compatible avec les composants sélectionnés (ex: un régulateur 5V n'est pas compatible avec une alimentation 3.3V sans convertisseur). Tension incompatible → verdict ROUGE, proposition "Vérifier la compatibilité tension alimentation/ composants".

2. **Placement mécanique vs composants :** Les emplacements mécaniques des composants (connecteurs, bords de carte) ne violent pas les contraintes d'espacement (ex: deux composants ne doivent pas se chevaucher, un connecteur doit être à au moins 5mm du bord). Contrainte violée → verdict ROUGE, proposition "Régler le placement mécanique".

3. **Règles de puissance vs consommation :** La puissance totale consommée par les composants ne dépasse pas les capacités de l'alimentation ou du plan de masse. Surcharge thermique → verdict ROUGE, proposition "Vérifier le dimensionnement thermique".

4. **Signaux vs brochage :** Les signaux différentiels (ex: RS485, CAN) sont correctement brochés (pairs bien associés). Brochage incorrect → verdict ROUGE, proposition "Corriger le brochage du signal différentiel".

5. **Temps de réponse vs composants horloge :** La fréquence des composants horloge (oscillateurs, MCU) est compatible avec les temps de réponse du système. Incompatibilité temporelle → verdict ROUGE, proposition "Vérifier les contraintes temporelles".

**Résultat de la vérification :**

- Si **aucune incohérence croisée** n'est détectée → **Verdict VERT** (validation finale, le CDC2 est cohérent).
- Si **au moins une incohérence** est détectée → **Verdict ROUGE** avec :
  - Identifiant de l'incohérence (ex: "incohérence_alim_composant", "incohérence_placement")
  - Message utilisateur clair expliquant le conflit
  - Proposition de correction (texte type ou sélection rapide)

**Message affiché à l'utilisateur en cas de verdict ROUGE (incohérence croisée) :**

> "Le CDC2 présente des incohérences croisées qui doivent être résolues avant validation. Voici les points à vérifier :"
> 
> ❌ Incohérence 1 — Alimentation/Composant : *tension 3.3V incompatibe avec composant 5V* → "Vérifier la compatibilité tension"
> ✅ Incohérence 2 — Placement mécanique : *aucune* → "Aucun conflit d'espacement"
> ❌ Incohérence 3 — Signal différentiel : *brochage RS485 incorrect* → "Corriger le brochage RS485"
> ...

**Stockage du verdict en base :**

Le verdict et les critères associés sont stockés dans le modèle `PcbCheckpoint` via le champ `criteresValides Json?` (tableau [{criterionId, verdict, detail}] @default([])), ce qui permet de traquer l'historique des passes de validation.

---

### 7. Critère n°3 — Absence de contradictions (Passe 2 du Module 1)

**État :** Critère formel défini — applicable en Passe 2 du Module 1.

**Énoncé :**
> Le verdict VERT n'est rendu que si **aucun point contradictoire** n'est présent dans le CDC2. Cela signifie que tous les choix techniques et paramètres du CDC2 doivent être cohérents entre eux, sans conflits de valeur, d'unités ou de statut.

**Conditions précises à vérifier par le Module 1 (Boucle de validation itérative) :**

1. **Unités de mesure cohérentes :** Toutes les valeurs numériques utilisent des unités de mesure compatibles dans chaque bloc (ex: résistances en Ω, condensateurs en µF, fréquences en Hz). Unités incompatibles → verdict ROUGE, proposition "Rendre cohérentes les unités de mesure".

2. **Valeurs limites respectées :** Toutes les valeurs paramètres (résistances, condensateurs, tensions, fréquences) sont dans les gammes spécifiées par les datasheets ou règles d'art. Valeur hors limites → verdict ROUGE, proposition "Vérifier la valeur paramétrique contre datasheet".

3. **Aucun conflit de fonction :** Aucun composant n'a une fonction contradictoire attribuée (ex: un composant marqué "réglage de gain" et "filtrer" en même temps pour la même fonction). Conflit de fonction → verdict ROUGE, proposition "Clarifier la fonction du composant".

4. **Compatibilité technologie vs application :** La technologie des composants (technologie de montage, type de boîtier) est adaptée à l'application visée (ex: composants CMS pour espace restreint, composants traversants pour prototypage). Incompatibilité technologie → verdict ROUGE, proposition "Adapter la technologie au contexte d'utilisation".

5. **Redondance incohérente :** Aucune fonctionnalité n'est doublonnée de manière redondante sans but explicite (ex: deux régulateurs de tension identical pour une seule alimentation, sauf si redondance de sécurité explicite). Redondance inutile → verdict ROUGE, proposition "Rationaliser les composants redondants".

**Résultat de la vérification :**

- Si **aucune contradiction** n'est détectée → **Verdict VERT** (validation finale, le CDC2 est contradictoire).
- ❌ Au moins une contradiction détectée → **Verdict ROUGE** avec :
  - Identifiant de la contradiction (ex: "contradiction_unités", "contradiction_fonction", "contradiction_technology")
  - Message utilisateur clair expliquant le conflit
  - Proposition de correction (texte type ou sélection rapide)

**Message affiché à l'utilisateur en cas de verdict ROUGE (contradiction) :**

> "Le CDC2 présente des contradictions qui doivent être résolues avant validation. Voici les points à vérifier :"
> 
> ❌ Contradiction 1 — Unités : *résistance en kΩ condensateur en µF non compatible* → "Rendre cohérentes les unités"
> ✅ Contradiction 2 — Fonction : *aucune* → "Aucun conflit de fonction détecté"
> ❌ Contradiction 3 — Technologie : *composants traversants pour application CMS exigée* → "Adapter la technologie au contexte"
> ...

**Stockage du verdict en base :**

Le verdict et les critères associés sont stockés dans le modèle `PcbCheckpoint` via le champ `criteresValides Json?` (tableau [{criterionId, verdict, detail}] @default([])), ce qui permet de traquer l'historique des passes de validation.

---

### 8. Critère n°4 — Validité des règles Niveau 1 (Passe 2 du Module 1)

**État :** Critère formel défini — applicable en Passe 2 du Module 1.

**Énoncé :**  
> Le verdict VERT n'est rendu que si **toutes les règles de base du Niveau 1 (Moteur de Règles)** sont respectées dans le CDC2. Le Moteur de Règles garantit la cohérence minimale et empêche les erreurs grossières.

**Conditions précises à vérifier par le Module 1 (Boucle de validation itérative) :**

1. **Règle LED-limitation :** Si un LED est présent dans le CDC2, une résistance de limitation est clairement spécifiée ou sélectionnée. LED sans résistance → verdict ROUGE, proposition "Ajouter une résistance de limitation".
2. **Règle alimentation-stabilisation :** Si une alimentation est spécifiée (ex: 5V, 12V, 24V), les composants d'alimentation associés (condensateurs de découplage, régulateurs) sont correctement sélectionnés. Alimentation non stabilisée → verdict ROUGE, proposition "Vérifier le circuit de stabilisation".
3. **Règle de masse de terre :** Tout circuit électronique possède au moins un net de masse (GND) correctement désigné. Pas de GND désigné → verdict ROUGE, proposition "Désigner un net de masse (GND)".
4. **Règle de compatibilité de technologie :** Les composants sélectionnés utilisent une technologie de montage compatible avec le type de panneau spécifié (ex: composants CMS pour panneau CMS, traversants pour prototypage). Incompatibilité technologie → verdict ROUGE, proposition "Adapter la technologie des composants".
5. **Règle de sécurité de base :** Les composants critiques (alimentation, oscillateur, microcontrôleur) ne sont pas placés de manière à violer les contraintes de sécurité de base (ex: haute tension non isolée accessible). Non respectée → verdict ROUGE, proposition "Réviser le placement des composants critiques".

**Résultat de la vérification :**

- ✅ **Toutes les règles Niveau 1 respectées** → **Verdict VERT** (validation finale, le CDC2 respecte les règles de base).
- ❌ **Au moins une règle non respectée** → **Verdict ROUGE** avec :
  - Identifiant de la règle non respectée (ex: "regle_led_limitation", "regle_alim_stabilisation", "regle_masse", "regle_technologie", "regle_safety")
  - Message utilisateur clair expliquant la règle violée
  - Proposition de correction (texte type ou sélection rapide)

**Message affiché à l'utilisateur en cas de verdict ROUGE (règle Niveau 1 non respectée) :**

> "Le CDC2 ne respecte pas toutes les règles de base du Moteur de Règles. Voici les points à corriger :"
> 
> ❌ Règle LED-limitation : *LED sélectionnée sans résistance de limitation* → "Ajouter une résistance de 220Ω"
> ✅ Règle alimentation-stabilisation : *aucune* → "Circuit de stabilisation OK"
> ❌ Règle de masse : *aucun net GND désigné* → "Désigner un net GND"
> ❌ Règle technologie : *composants traversants pour panneau CMS exigé* → "Utiliser des composants traversants"
> ❌ Règle sécurité : * composant critique non isolé* → "Réviser le placement des composants critiques"

**Stockage du verdict en base :**

Le verdict et les critères associés sont stockés dans le modèle `PcbCheckpoint` via le champ `criteresValides Json?` (tableau [{criterionId, verdict, detail}] @default([])), ce qui permet de traquer l'historique des passes de validation.

---

### 9. Critère n°5 — Traçabilité et sources complètes (Passe 2 du Module 1)

**État :** Critère formel défini — applicable en Passe 2 du Module 1.

**Énoncé :**  
> Le verdict VERT n'est rendu que si **toutes les sélections et décisions de conception du CDC2 sont traçables avec des sources documentées**. La traçabilité garantit que chaque choix peut être retracé jusqu'à son origine (datasheet, norme, calcul, décision utilisateur) pour audit et maintenance future.

**Conditions précises à vérifier par le Module 1 (Boucle de validation itérative) :**

1. **Référence composant :** Chaque composant sélectionné dans le CDC2 possède une référence de datasheet ou de fournisseur documentée. Composant sans référence → verdict ROUGE, proposition "Ajouter référence composant".
2. **Source règle applicable :** Chaque règle technique appliquée (tension, résistance, fréquence) est justifiée par une référence (norme, calcul, datasheet). Règle sans source → verdict ROUGE, proposition "Justifier la source de cette règle".
3. **Documentation de décision :** Les décisions de conception non-obvious (choix de technologie, compromis coût/performance) sont documentées dans le CDC2. Décision non documentée → verdict ROUGE, proposition "Ajouter la justification de la décision".
4. **Traçabilité versionnelle :** Tout changement entre les versions du CDC2 (v1 → v2) est documenté avec un changelog expliciquant ce qui a changé et pourquoi. Changement non documenté → verdict ROUGE, proposition "Documenter les modifications versionnelles".
5. **Couverture source :** Au moins 80% des blocs CDC2 ont au moins une source citée. Couverture < 80% → verdict ROUGE, proposition "Citer les sources manquantes".

**Résultat de la vérification :**

- ✅ **Toutes les conditions de traçabilité remplies** → **Verdict VERT** (validation finale, le CDC2 est pleinement traçable).
- ❌ **Au moins une condition non remplie** → **Verdict ROUGE** avec :
  - Identifiant de la condition non remplie (ex: "trace_ref_component", "trace_source_règle", "trace_décision", "trace_versionnelle", "trace_couverture")
  - Message utilisateur clair expliquant l'élément manquant
  - Proposition de correction (texte type ou sélection rapide)

**Message affiché à l'utilisateur en cas de verdict ROUGE (traçabilité incomplète) :**

> "Le CDC2 présente des manques de traçabilité qui doivent être comblés avant validation. Voici les points à compléter :"
> 
> ❌ Référence composant : *Résistance R1 sans datasheet référencée* → "Ajouter référence fournisseur"
> ✅ Source règle : *toutes les règles ont justification* → "Documentation OK"
> ❌ Documentation décision : *compromis coût/performance non justifié* → "Ajouter la justification du choix"
> ❌ Traçabilité versionnelle : *passage v1→v2 non documenté* → "Documenter les modifications"
> ❌ Couverture source : *seulement 60% des blocs ont des sources* → "Citer les sources des 10 blocs restants"

**Stockage du verdict en base :**

Le verdict et les critères associés sont stockés dans le modèle `PcbCheckpoint` via le champ `criteresValides Json?` (tableau [{criterionId, verdict, detail}] @default([])), ce qui permet de traquer l'historique des passes de validation.

**Critères supplémentaires (optionnels) — n°6+ :**

Les critères n°6 et suivants sont des critères optionnels qui s'ajoutent aux critères fondamentaux n°1 à n°5. Ils permettent d'approfondir la validation selon les besoins spécifiques du projet (footprints, optimisations, etc.) sans impacter le verdict VERT/ROUGE de base si omis. Ils sont pleinement intégrés dans l'interface `CdcValidationChecklist.tsx` et stockés dans `PcbCheckpoint.criteresValides`.

**Exemples de critères n°6+ :**
- **n°6** — Références footprints : chaque composant possède un footprint valide dans la bibliothèque KiCad.
- **n°7** — Optimisations Niveau 3 : propositions créatives de réduction de coût, de taille ou de consommation énergétique.
- **n°8** — Validation finale : validation complète du CDC2 prêt pour transmission au Module 2.

---

## Syntaxe importante à respecter

Dans les schémas Prisma, utiliser impérativement :
- `@default(now())` — et jamais `now__`
- `@default(cuid())` — et jamais `cuid__`
- `@default(uuid())` — et jamais `uuid__`
- `@default(0)` pour les entiers
- `@default([])` ou `@default([])` selon le cas pour les tableaux JSON

## Syntaxe des relations

Les relations doivent être définies des deux côtés avec des noms de relation matching :
- Côté "1" : `@relation(name: "NomDeLaRelation")`
- Côté "N" : `@relation(name: "NomDeLaRelation")`

Les champs `fields` et `references` s'écrivent au niveau de la propriété `@relation`, pas sur les champs individuels (sauf cas particuliers).

## Base de données vectorielle locale

Le modèle `VectorConfig` configurer la connexion à une base vectorielle locale (SQLite avec extension `sqlite-vss` ou `sqlite-vec`, ou LanceDB). Le fichier DB est stocké sur le poste Tauri, pas dans le cloud. Les métadonnées par chunk comprennent : `document_type`, `function`, `component`, `context`, `path`.

## Prochaines sous-étapes (dépendent de validation de 1.1)

| Sous-étape | Objectif | Dépend de |
|------------|----------|-----------|
| **1.2** | Interface `CdcValidationChecklist.tsx` (8 critères rétractables) | 1.1 |
| **1.3** | Prompt de génération CDC2 (tailor aux champs Prisma réels) | 1.1 |
| **1.4** | Moteur de recherche vectorielle locale | 1.1 |
| **1.5** | Test d'ingestion first source (JLCPCB-KiCad-Library, 5 composants) | 1.1 |
| **1.6** | Test boucle validation Module 1 Passe 2 sur 1 CDC golden set | 1.2 + 1.3 + 1.4 |

**La Sous-Étape 1.1 est conceptuellement complète.** Les modifications au schéma Prisma doivent être appliquées par le développeur en respectant la syntaxe `@default(now())` (sans double underscore) et les conventions de relations décrites ci-dessus.