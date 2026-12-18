# RÈGLES D'OR — PartIVA

**Type :** Document de principes fondateurs (transversal)
**Version :** 1.0
**Date :** 2026-12-03
**Statut :** Validé par le coordinateur
**Portée :** Les 4 chantiers (CDC, Compilation, Conception, Pose/Routage)

## Préambule

Ces 19 règles d'or sont la "Constitution" du projet. Elles s'appliquent à toutes les étapes, tous les chantiers, toutes les décisions. Toute exception nécessite une décision explicite du coordinateur, documentée dans `DECISIONS.md`.

## R1 — Source de Vérité Unique

Le PCB Core (base de données, modèles Prisma) est la source de vérité. KiCad n'est qu'une représentation synchronisée. Toute modification dans KiCad doit être remontée dans le PCB Core, et inversement. Référence : décision (ae).

## R2 — Traçabilité

Chaque étape (CDC, Compilation, Conception, Pose) doit produire des preuves brutes (logs, diffs, captures, exports). Un résultat non vérifié ne peut pas être validé. Référence : Charte §11.

## R3 — Fallback Intelligent

Le fallback multi-provider LLM est une sécurité, pas une excuse. L'IA doit être optimisée pour utiliser le provider le plus fiable. Les providers en 401/402 doivent être retirés ou rechargés. Référence : `D-LLM-MODELES-OBSOLETES`.

## R4 — Propagation

Un changement dans le CDC doit se propager jusqu'à la pose, sans rupture. L'utilisateur doit pouvoir "voir" l'impact de ses choix. Chaque étape doit être itérative et réversible.

## R5 — Modularité

Les 4 chantiers doivent être développés de manière modulaire. L'évolution d'un chantier ne doit pas casser les autres. Les interfaces entre chantiers doivent être clairement définies.

## R6 — Sobriété

Chaque fichier, chaque fonction, chaque composant doit avoir une responsabilité claire. Pas de duplication, pas de sur-ingénierie. Référence : Charte §14.

## R7 — Périmètre

Le produit est un studio de conception de cartes électroniques. Toute fonctionnalité hors périmètre PCB-only nécessite une décision explicite du coordinateur. Référence : Charte §17.

## R8 — Documentation

Toute décision validée doit être documentée dans `DECISIONS.md`. Toute dette ouverte doit être documentée dans `DETTES.md`. Toute session doit être tracée dans `INDEX.md`.

## R9 — Revue

Chaque chantier doit être revu par un pair (ou par l'IA externe) avant d'être déclaré "clos". Aucune clôture sans validation externe.

## R10 — Évolution

Ce fichier peut évoluer. Toute modification doit être proposée par l'IA externe, validée par le coordinateur, et documentée dans `DECISIONS.md`.

## R11 — Guidage par les Règles d'Art

Le Module 1 (CDC) doit intégrer un moteur de règles d'art (Niveau 1) qui guide l'IA dans l'interprétation de CDC1. Ce moteur est complété par une base de connaissances (Niveau 2) et un système créatif (Niveau 3). L'utilisateur reste le décideur final : CDC2 est éditable, et ses corrections alimentent l'apprentissage.

## R12 — RAG Local et Structuré

La BDD vectorielle est locale (poste Tauri), découplée de la BDD relationnelle web. Les documents sont organisés selon une arborescence sémantique dont les noms de fichiers et de dossiers portent le contexte. Chaque chunk vectorisé porte des métadonnées (`document_type`, `function`, `component`, `context`, `path`). Le retrieval filtre par métadonnées avant la recherche vectorielle. Les sources prioritaires sont JLCPCB-KiCad-Library, CircuitSnips et TI Application Notes.

## R13 — Validation Itérative du CDC

Le Module 1 (CDC) fonctionne en boucle : chaque validation de l'utilisateur déclenche une nouvelle passe du Module 1, jusqu'à obtention d'un verdict VERT. La boucle ne s'arrête que sur un verdict VERT. Les critères de vérification sont présentés sous forme de liste rétractable de propositions à sélectionner (obligatoires, contextuels, optionnels). CDC2 est un texte technique rédigé par PartIVA, structuré, avec sources citées, stocké en base avec les sélections de l'utilisateur.

## R14 — Contexte Partagé et Négociation

Les Modules 1 et 2 partagent un objet `ProjectContext` qui contient les décisions prises (alternatives refusées, critères validés avec réserves, optimisations refusées, points d'attention). Le Module 2 doit lire ce contexte avant ses calculs. Si le Module 2 détecte une incohérence avec le CDC, il déclenche une négociation bloquante qui doit être résolue avant de produire SPEC1.

## R15 — Versionnage et Traçabilité des Décisions

Chaque version de CDC2 et de SPEC1 doit être stockée avec numéro de version, diff, signature (qui a validé, quand, verdict), et lien de dépendance. Si CDC2 change, SPEC1 est marqué obsolète et doit être régénéré. Le versionnage est la garantie de la traçabilité des décisions.

## R16 — Pont d'Approvisionnement et Qualité des Données

Le pont d'approvisionnement (data pipeline) est le garant de la qualité des données injectées dans la BDD relationnelle (règles d'art) et la BDD vectorielle (RAG_CDC, RAG_SPEC). Il doit :
- Collecter les documents depuis les sources web identifiées (JLCPCB, CircuitSnips, TI, PCB Parts MCP, KiCad DRC, IPC, etc.).
- Normaliser les formats (PDF, HTML, Markdown, JSON, S-expressions) en Markdown structuré.
- Enrichir chaque document avec ses métadonnées (document_type, module, function, component, context, source, version).
- Router chaque document vers la BDD appropriée (relationnelle ou vectorielle).
- Indexer les chunks avec le même modèle d'embedding que celui utilisé pour les requêtes.
- Assurer la mise à jour périodique des sources.

## R17 — Pont d'Approvisionnement et Qualité des Données

Le pont d'approvisionnement (data pipeline) est le garant de la qualité des données injectées dans la BDD relationnelle (règles d'art) et la BDD vectorielle (RAG_CDC, RAG_SPEC). Il doit :
- Collecter les documents depuis les 17 sources web identifiées (JLCPCB, CircuitSnips, TI, PCB Parts MCP, KiCad DRC, IPC, etc.).
- Normaliser les formats (PDF, HTML, Markdown, JSON, S-expressions) en Markdown structuré.
- Enrichir chaque document avec ses métadonnées (document_type, module, function, component, context, source, version).
- Router chaque document vers la BDD appropriée (relationnelle ou vectorielle).
- Indexer les chunks avec le même modèle d'embedding que celui utilisé pour les requêtes.
- Assurer la mise à jour périodique des sources (cron, checksum).
- Détecter et dédupliquer les doublons (SHA-256).
- Vérifier les licences avant ingestion.

## R18 — Validation Itérative du Design (Conception)

Le Module 3 (Conception) fonctionne en boucle : l'utilisateur modifie `DESIGN1`, clique sur « Vérifier », le Module 3 (Passe 2) rend un verdict VERT/ROUGE. La boucle ne s'arrête que sur un verdict VERT. L'interface est une liste rétractable de propositions à sélectionner, avec des critères typés (obligatoires Niveau 1, contextuels Niveau 2, optionnels Niveau 3). Chaque verdict est stocké dans `DesignValidation` et chaque sélection dans `DesignSelection`, avec justification et diff. `DESIGN1` validé est transmis au Module 4.

## R19 — Outils d'Exécution du Module 3

Le Module 3 (Conception) doit s'appuyer sur des outils open source éprouvés pour le placement et la génération de netlist, plutôt que de réimplémenter des algorithmes de placement. L'IA (Niveau 3) décide de la stratégie de placement ; l'outil d'exécution (ex: `kicad-tools`, `Traceforge`, `pyplacer`, `circuit-weaver`) réalise les calculs géométriques et produit `DESIGN1`. Le choix de l'outil doit privilégier les sorties JSON/CLI/API Python compatibles KiCad, sans dépendance GUI, et s'intégrer au flux « IA + règles + BDD ».

## R20 — Alignement Documentaire sur le Code

La documentation (ROADMAP_EVOLUTION.md, PROMPT_DE_REPRISE.md, ETAT_COURANT.md) doit refléter la réalité du code. Les chemins documentés doivent correspondre aux chemins réels. Les tables Prisma documentées doivent correspondre aux tables réelles. Les dettes doivent référencer des fichiers existants. Tout écart doit être corrigé en priorité (avant de passer à l'étape suivante). R18 et R19 sont conservées.
