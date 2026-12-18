# RAG-ELK-LOT3-SPEC — Lecture (read-only)

Date: 2026-12-16
Source spec: `docs/roadmap/RAG_ELECTRICAL_KNOWLEDGE.md`

## 1) Recherche (preuves)

`Select-String -Path docs/roadmap/RAG_ELECTRICAL_KNOWLEDGE.md -Pattern 'LOT3|validation|conflit|indexation|intégration'`

Résultats:
- L68: `| RAG-ELK-LOT3 | Validation/résolution conflits | candidats | pins validés/needs_review | rapport conflits + tests |`
- L69: `| RAG-ELK-LOT4 | Enrichissement pin (intégration) | pins validés + design state | pins enrichis dans pipeline NET/M2 | diff code + tests + preuve runtime |`
- L74: Pont d'approvisionnement ... collecte/normalisation/indexation.
- L76: Module 02 Electrical Knowledge (modèle pin/constraints) - intégration additive.
- L84: `Conflit entre sources -> conserver les deux + `needs_review`.`

## 2) Section LOT3 (spec §5, L62-71)

| Lot | Nom | Entrée | Sortie | Preuve |
|---|---|---|---|---|
| RAG-ELK-LOT3 | Validation/résolution conflits | candidats | pins validés/needs_review | rapport conflits + tests |

Contexte pipeline:
- LOT1 (clos): collecte datasheets + manifest hash/source.
- LOT2 (clos): extraction structurée déterministe -> candidats pin électriques JSON.
- LOT3: validation/résolution conflits -> pins validés/needs_review.
- LOT4: enrichissement pin (intégration) pins validés + design state -> pipeline NET/M2.
- LOT5: preuve circuit réel.

## 3) Contraintes applicables (spec §4/§7)

- `null` si non prouvé.
- `needs_review` si extrait mais ambigu/contradictoire.
- `source_references` obligatoire quand une valeur non-null est posée.
- Pas de valeur inventée.
- Risque L84: conflit entre sources -> conserver les deux + `needs_review`.

## 4) État après LOT2 (factuel)

- Artefact LOT2 (gitignored): `data/rag-electrical/cmxcgfelq00002ofc4sty18if/pins.json`
- Preuve LOT2: `docs/sessions/preuves/2026-12-15/RAG-ELK-LOT2/runtime.json`
- Résumé runtime: `extracted=0, partial=2, unknown=3, pins=11`
  - U1 (NE555) 8 pins partial (VCC 4.5-16V, OUT 225mA max, needs_review, source_references tracées)
  - LDO (AMS1117) 3 pins partial (VIN max 18V, Iout max 1A, needs_review, variante non résolue)
  - C1/C2/D1 unknown (pas de datasheet locale)
- `D-NET-PIN-DATA-ABSENT` (Haute) partiellement résolu, reste active.

## 5) Confirmation périmètre LOT3 (dit / non dit)

**Dit explicitement:**
- Entrée: candidats (LOT2). Sortie: pins validés/needs_review. Preuve: rapport conflits + tests.
- Règle conflit: conserver les deux + `needs_review` (L84).
- Contraintes no-invention / source_references / needs_review si ambigu.

**Ne dit PAS explicitement (à arbitrer):**
- Fichier/module cible (ex: `src/lib/rag/electrical-knowledge-validate.ts` ?) — non spécifié.
- Format sortie "pins validés" (même schéma PinData + champ statut? nouveau schéma?) — non spécifié.
- Stockage artefact (data/rag-electrical/.../validated.json ?) — non spécifié.
- Règles de validation concrètes au-delà du conflit sources (cohérence unités, min<=max, plage physiquement plausible, doublons pin_id, etc.) — non spécifiées.
- Comportement quand une seule source existe (cas actuel: 1 source locale par ref) — non spécifié.
- Lien avec LOT4 (intégration NET/M2) — LOT3 ne doit pas intégrer (LOT4).

## 6) Recommandation minimale (pour arbitrage, sans coder)

- LOT3 minimal sûr: prendre les candidats LOT2, appliquer règles déterministes de validation sans invention:
  - vérifier structure/champs obligatoires PinData;
  - vérifier cohérence simple (si min/max présents alors min<=max; source_references non vide si valeur non-null);
  - détecter conflits (même pin_id, valeurs différentes / sources différentes) => conserver les deux + `needs_review`;
  - produire `validated`/`needs_review`/`unknown` par pin + rapport conflits JSON.
- Stockage: `data/rag-electrical/<projectId>/pins-validated.json` (gitignored) + preuve `docs/sessions/preuves/.../RAG-ELK-LOT3/runtime.json`.
- Pas d'intégration NET/M2, pas d'endpoint, pas de table Prisma, pas de LLM.

## Verdict

**VERT (lecture seule).** LOT3 est défini par la spec (entrées/sorties/preuve + règle conflit), mais format de sortie détaillé, règles de validation concrètes et stockage ne sont pas spécifiés — arbitrage coordinateur requis avant prompt code. Aucune modification effectuée.
