# CDC-8-SPEC — Lecture (read-only)

Date: 2026-12-16
Objet: vérifier la spec "CDC-8 (Engineering Knowledge / RAG, E.1-CDC-g)" avant émission prompt code.

## 1) Recherches (preuves brutes)

- `Select-String docs/roadmap/ROADMAP_EVOLUTION.md -Pattern 'CDC-8|Engineering Knowledge|E\.1-CDC-g'` => **aucun résultat**.
- `Select-String docs/roadmap/ROADMAP_EVOLUTION.md -Pattern 'E\.1-CDC-g|Engineering Knowledge'` => **aucun résultat**.
- `Select-String docs/roadmap/RAG_ELECTRICAL_KNOWLEDGE.md -Pattern 'CDC-8|Engineering Knowledge|E\.1-CDC-g|RAG-ELK-LOT1'` => ligne 66 (table pipeline): `RAG-ELK-LOT1 | Collecte datasheets | références composants (U1/C1/C2/D1/LDO) | documents bruts + métadonnées provenance | manifest fichiers/hash/source`.
- `Select-String docs/roadmap/PONT_APPROVISIONNEMENT.md -Pattern 'CDC-8|Engineering Knowledge|E\.1-CDC-g|RAG-ELK'` => **aucun résultat**.
- `Select-String docs/etat/ETAT_COURANT.md -Pattern 'RAG-ELK|CDC-8|Engineering Knowledge'`:
  - L6: `Prochaine étape : RAG-ELK-LOT1 (collecte datasheets/extraction tensions, après validation spec/pont) puis CDC-8 (Engineering Knowledge / RAG, E.1-CDC-g) - séquentiel R2.`
  - L38: `Prochaine étape (séquentiel R2) : RAG-ELK-LOT1 (entre CDC-7 et CDC-8, recommandé) ; puis CDC-8 Engineering Knowledge/RAG. (O1/CDC-2/O3/O4/O8-a/b/CDC-3/CDC-4/CDC-5/CDC-6/CDC-7 clos.)`

## 2) Constats

- **Aucune section `CDC-8` ni `E.1-CDC-g` dans `ROADMAP_EVOLUTION.md`.** Les sections CDC présentes: CDC-2 (L839), CDC-5 (L797), CDC-6 (L806), CDC-7 (L815).
- La spec exécutable existante pour "Engineering Knowledge / RAG" est `docs/roadmap/RAG_ELECTRICAL_KNOWLEDGE.md` (spécification, 2026-12-15, docs only). Elle définit le pipeline **RAG-ELK-LOT1..5** (pas de "CDC-8").
- Spec dépendance: `docs/roadmap/PONT_APPROVISIONNEMENT.md` (5 couches Collecteur/Normaliseur/Enrichisseur/Routeur/Indexeur; tables Prisma cibles Rule/RuleCategory/RuleApplication/RuleValidation/CdcReference/ComponentCatalog; scripts cibles; **A6 non validé** => pas de création table Prisma).
- ETAT_COURANT nomme "CDC-8 (Engineering Knowledge / RAG, E.1-CDC-g)" comme étape après RAG-ELK-LOT1, mais le libellé est ambigu (L38 dit "RAG-ELK-LOT1 entre CDC-7 et CDC-8" puis "puis CDC-8 Engineering Knowledge/RAG").

## 3) Spec RAG_ELECTRICAL_KNOWLEDGE.md (extraits utiles)

- Objectif: débloquer `D-NET-PIN-DATA-ABSENT` (Haute) en enrichissant pins/composants avec caractéristiques électriques vérifiables (tension/courant/type électrique/contraintes), sources fiables. Aucune valeur inventée (`null` + `needs_review` + `source_references`).
- Cible minimale: U1 (NE555) 8 pins; C1/C2 2 pins; D1 2 pins; LDO si présent.
- Format pin cible: `pin_id, component_ref, pin_number, pin_name, electrical_type, voltage_limits{min_v,max_v,nominal_v}, current_limits{min_a,max_a,nominal_a}, source_references[], verification_status, notes`.
- Pipeline:
  - RAG-ELK-LOT1 Collecte datasheets (réf U1/C1/C2/D1/LDO) -> documents bruts + métadonnées provenance (manifest/hash/source)
  - RAG-ELK-LOT2 Extraction structurée -> candidats pin JSON
  - RAG-ELK-LOT3 Validation/résolution conflits -> pins validés/needs_review
  - RAG-ELK-LOT4 Enrichissement pin (intégration) -> pins enrichis pipeline NET/M2
  - RAG-ELK-LOT5 Preuve circuit réel -> U1/C1/D1 non-null ou needs_review tracé
- Dépendances: PONT_APPROVISIONNEMENT.md; RAG local `searchRag`; Module 02 Electrical Knowledge (additif). A1/A6 non validés.
- Risques: datasheet absente/licence, extraction non fiable, unités/conditions, conflit sources.
- Critères spec: OK (définis). Critères lots futurs: valeurs non-null ou needs_review + source_references obligatoires + tests + preuve runtime brute.

## 4) PONT_APPROVISIONNEMENT.md (extraits utiles)

- 5 couches: Collecteur, Normaliseur, Enrichisseur, Routeur, Indexeur.
- Sources: 17 sources v8.40 (JLCPCB-KiCad-Library, CircuitSnips, TI, PCB Parts MCP Server, KiCad DRC, Footprintku AI, AtlasPCB, T/ZSA 304-2025, IPC, DigiKey, Octopart, Mouser, Archive Team, FireFish, KiCad Docs, etc.) — aucune source inventée sans traçabilité.
- Tables Prisma cibles (planifiées, **non créées**): Rule, RuleCategory, RuleApplication, RuleValidation, CdcReference, ComponentCatalog. A6 non validé.
- Scripts cibles planifiés: collector.ts, normalizer.ts, enricher.ts, router.ts, indexer.ts, pipeline.ts (non créés).
- Règle structurée cible JSON définie (rule_id/category/component/target/constraint/priority/source/verification_status).

## 5) Réponse aux questions du prompt

- **Spec CDC-8 complète dans roadmap?** Non. Aucun "CDC-8" / "E.1-CDC-g" dans `ROADMAP_EVOLUTION.md`.
- **Périmètre CDC-8?** Non défini comme lot CDC numéroté dans roadmap. Le travail "Engineering Knowledge / RAG" est spécifié par `RAG_ELECTRICAL_KNOWLEDGE.md` (RAG-ELK-LOT1..5).
- **Lien RAG-ELK-LOT1 / CDC-8 / prérequis:** ETAT_COURANT place RAG-ELK-LOT1 avant "CDC-8 Engineering Knowledge/RAG" mais la formulation est ambiguë (RAG-ELK est lui-même le chantier Engineering Knowledge). RAG-ELK-LOT1 est le **premier lot** du pipeline RAG-ELK (collecte datasheets) — pas bloqué par un CDC-8 séparé; c'est le point d'entrée logique.
- **RAG-ELK-LOT1 prérequis de CDC-8 ou indépendant?** Ambigu dans ETAT_COURANT. Factuellement: RAG-ELK-LOT1..5 sont séquentiels entre eux (spec §5). Aucun CDC-8 code spec n'existe.

## 6) Recommandation (factuelle, pour arbitrage coordinateur)

1. Clarifier la nomenclature: "CDC-8" dans ETAT_COURANT semble désigner le chantier Engineering Knowledge/RAG = pipeline RAG-ELK. À confirmer.
2. Si confirmé: le prochain lot exécutable est **RAG-ELK-LOT1** (collecte datasheets, manifest/hash/source), séquentiel R2, sans code Prisma (A6) ni nouvel endpoint (A1) sauf décision.
3. Avant code RAG-ELK-LOT1: confirmer périmètre exact (collecte locale uniquement? téléchargement externe? quels formats? où stocker? manifest format?) car LOT1 implique sources externes/licences (risque §7).
4. Ne pas inventer une spec CDC-8 absente.

## Verdict

**VERT (lecture seule)** — preuve collectée. **Spec "CDC-8" absente du roadmap; spec réelle disponible = `RAG_ELECTRICAL_KNOWLEDGE.md` (RAG-ELK-LOT1..5).** Arbitrage nomenclature/périmètre requis avant prompt code.
