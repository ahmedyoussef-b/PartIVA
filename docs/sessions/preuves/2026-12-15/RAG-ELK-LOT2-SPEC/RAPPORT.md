# RAG-ELK-LOT2-SPEC — Lecture (read-only)

Date: 2026-12-16
Source spec: `docs/roadmap/RAG_ELECTRICAL_KNOWLEDGE.md`

## 1) Recherche (preuves)

`Select-String -Path docs/roadmap/RAG_ELECTRICAL_KNOWLEDGE.md -Pattern 'LOT2|extraction|tension|courant|verification_status|source_references'` (extraits):
- L13: C1/C2 pins 2, caractéristiques pertinentes (tension nominale/max) non-null ou `needs_review`.
- L17: Aucune valeur inventée : absence = `null` + `needs_review` + `source_references` vide/explicite.
- L37-60: format pin cible + contraintes (`source_references` obligatoire si valeur non-null; `verification_status` verified|needs_review|unknown).
- L67: `RAG-ELK-LOT2 | Extraction structurée | datasheets/texte | candidats pin électriques (JSON) | extrait brut + JSON + tests`.
- L82: Risque "Extraction LLM/OCR non fiable -> valeurs contradictoires, faux positifs".
- L94-98: critères lots futurs (U1 pins 8 / C1/C2 / D1 non-null ou needs_review + source_references; tests + preuve runtime brute).

## 2) Section LOT2 (spec §5, L62-71)

| Lot | Nom | Entrée | Sortie | Preuve |
|---|---|---|---|---|
| RAG-ELK-LOT2 | Extraction structurée | datasheets/texte | candidats pin électriques (JSON) | extrait brut + JSON + tests |

Contexte pipeline:
- LOT1 (clos): collecte datasheets + manifest hash/source (local). 
- LOT2: extraction structurée -> candidats pin électriques (JSON).
- LOT3: validation/résolution conflits -> pins validés/needs_review.
- LOT4: enrichissement pin (intégration) pipeline NET/M2.
- LOT5: preuve circuit réel.

## 3) Format pin cible (spec §4, L35-60)

Champs minimaux: `pin_id, component_ref, pin_number, pin_name, electrical_type, voltage_limits{min_v,max_v,nominal_v}, current_limits{min_a,max_a,nominal_a}, source_references[{source,ref,locator,confidence}], verification_status, notes`.
Contraintes: `null` si non prouvé; `needs_review` si ambigu/contradictoire; `source_references` obligatoire quand valeur non-null posée; pas de valeur inventée.

## 4) Dépendances / risques (spec §6-7)

- Dépend LOT1 (manifest + documents bruts locaux). RAG local `searchRag` pour récupération. A1/A6 non validés.
- Risques: datasheet absente/licence incompatible -> unknown/needs_review; extraction LLM/OCR non fiable -> faux positifs; unités/conditions différentes; conflit sources.

## 5) État après LOT1 (factuel)

- Manifest runtime `docs/sessions/preuves/2026-12-15/RAG-ELK-LOT1/runtime.json`: U1 -> `spec_ne555-timer-datasheet-ti.cf9axu.md` (local, hash tracé); LDO -> `spec_ams1117-ldo-regulator-datasheet.cfedwt.md`; C1/C2/D1 = unknowns (pas de datasheet locale).
- Datasheet NE555 présente (texte extrait PDF, ~56k chars) mais bruitée (artefacts extraction) — extraction non triviale.
- D-NET-PIN-DATA-ABSENT (Haute) toujours ouverte.

## 6) Confirmation périmètre LOT2 (ce que la spec dit / ne dit pas)

**Dit explicitement:**
- Entrée: datasheets/texte. Sortie: candidats pin électriques (JSON). Preuve: extrait brut + JSON + tests.
- Format pin §4 obligatoire; source_references si valeur non-null; verification_status; pas d'invention.

**Ne dit PAS explicitement (à arbitrer):**
- Méthode d'extraction: LLM, parsing déterministe, regex, ou hybride — **non spécifié**.
- Où stocker le JSON candidats (fichier sous `data/`/`docs/`/`rag_data/`?) — **non spécifié**.
- Modèle/module cible (`src/lib/rag/...`? `src/lib/pcb/...`?) — **non spécifié**.
- Traitement C1/C2/D1 sans datasheet: candidats `unknown/needs_review` ou simplement exclus — **non spécifié** (mais contrainte "null/needs_review si absent" implique candidats unknown possibles).
- Couverture LDO: spec mentionne LDO "si présent au contexte" (objectif) et manifest LOT1 a LDO AMS1117 — **à confirmer**.
- Intégration dans `searchRag` ou pipeline existant — non demandé en LOT2 (LOT4 = intégration).

## 7) Recommandation minimale (pour arbitrage, sans coder)

- LOT2 minimal sûr: produire un JSON candidats pour les refs disposant d'une datasheet locale (U1, LDO) + candidats `unknown/needs_review` pour C1/C2/D1, avec `source_references` vide/null quand pas de valeur prouvée.
- Méthode: **déterministe/structuré d'abord** (template pin connu + extraction limitée aux valeurs explicitement prouvables) OU LLM avec garde-fous stricts; la spec signale le risque LLM/OCR (L82). Arbitrage requis.
- Stockage: fichier preuve/artefact local (ex. `data/rag-elk/<projectId>/pin-candidates.json`) + preuve brute sous `docs/sessions/preuves/...`.
- Ne pas brancher M3/M4/NET (LOT4). Ne pas créer endpoint/table.

## Verdict

**VERT (lecture seule).** Périmètre LOT2 compris au niveau spec, mais méthode d'extraction et stockage non spécifiés — arbitrage coordinateur requis avant prompt code. Aucune modification effectuée.
