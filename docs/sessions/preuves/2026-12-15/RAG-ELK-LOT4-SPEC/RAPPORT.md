# RAG-ELK-LOT4-SPEC — Lecture (read-only)

Date: 2026-12-16
Source spec: `docs/roadmap/RAG_ELECTRICAL_KNOWLEDGE.md`

## 0) Rappel LOT3 (traçabilité)

- Commit: `a5ae037 feat(rag): RAG-ELK-LOT3 - validation/résolution conflits (règles R1-R4, rapport conflits)`
- Preuves: `docs/sessions/preuves/2026-12-15/RAG-ELK-LOT3/` (`runtime.json`, `RAPPORT.md`)
- Tests: 6/6 PASS (electrical-knowledge-validate). Non-régression LOT3: 80 files / 773 tests PASS. Typecheck EXIT 0.
- Runtime (`cmxcgfelq00002ofc4sty18if`): `summary={"total":11,"validated":0,"needs_review":11,"unknown":0,"conflicts":0}` ; `report={"conflicts":[],"no_conflicts":true,"rules_applied":["R1","R2","R3","R4"]}`.
- C1/C2/D1: unknown candidates (pas de pins, pas de datasheet locale).

## 1) Recherche (preuves)

`Select-String -Path docs/roadmap/RAG_ELECTRICAL_KNOWLEDGE.md -Pattern 'LOT4|enrichissement|intégration|NET|M2|pipeline'`

Résultats (extraits):
- L9: "Débloquer `D-NET-PIN-DATA-ABSENT` (Haute) en enrichissant les pins/composants..." 
- L23-24: RAG branché M1/M2; RAG déjà utilisé M3 (`design-engine.ts`) et M4 (`generate-nets/route.ts`).
- L25: Dette cible `D-NET-PIN-DATA-ABSENT` (Haute).
- L35: "## 4. Format cible (enrichissement pin)"
- L62: "## 5. Pipeline (lots code futurs, séquentiels)"
- L69: LOT4 ligne pipeline (voir §2).
- L76: "Module 02 Electrical Knowledge (modèle pin/constraints) - intégration additive."
- L90: Lien explicite vers `D-NET-PIN-DATA-ABSENT`.

## 2) Section LOT4 (spec §5, L62-71)

| Lot | Nom | Entrée | Sortie | Preuve |
|---|---|---|---|---|
| RAG-ELK-LOT4 | Enrichissement pin (intégration) | pins validés + design state | pins enrichis dans pipeline NET/M2 | diff code + tests + preuve runtime |

Contexte pipeline:
- LOT3 (clos): validation/résolution conflits -> pins validés/needs_review.
- LOT4: enrichissement pin (intégration) -> pins enrichis dans pipeline NET/M2.
- LOT5: preuve circuit réel -> U1/C1/D1 non-null ou needs_review tracé.

## 3) Contraintes applicables (spec §4/§6/§7)

- Format pin §4: pin_id, component_ref, pin_number, pin_name, electrical_type, voltage_limits, current_limits, source_references, verification_status, notes.
- `null` si non prouvé; `needs_review` si ambigu/contradictoire; `source_references` obligatoire si valeur non-null; pas de valeur inventée.
- Dépendances §6: RAG local `searchRag` pour récupération; Module 02 Electrical Knowledge intégration additive; A1/A6 non validés (pas nouveaux endpoints/tables imposés sans décision).
- Risque: conflit sources -> conserver les deux + needs_review.

## 4) État après LOT3 (factuel)

- Artefact LOT3 gitignored: `data/rag-electrical/cmxcgfelq00002ofc4sty18if/pins-validated.json`
- Preuve LOT3: `docs/sessions/preuves/2026-12-15/RAG-ELK-LOT3/runtime.json`
- 11 pins total (U1 8, LDO 3) tous `needs_review` (héritage LOT2 extraction heuristique), 0 conflit.
- C1/C2/D1 unknown candidates (pas de datasheet locale => pas de pins).
- `D-NET-PIN-DATA-ABSENT` partiellement résolu, reste active.

## 5) Points d'intégration NET/M2 existants (code, lecture seule)

- `src/app/api/pcb/flux/generate-nets/route.ts:86` — `searchRag('rag_spec', 'routing nets clearance grouping power ground', 5)` (déjà présent; D-RAG-DUP: ne pas dupliquer).
- `src/lib/pcb/design/design-engine.ts:3` — importe `buildRagContext, searchRag`; L254-255 utilisent rag_spec/rag_cdc (déjà présents).
- `design-engine.ts` `DESIGN1` contient pins nets (`U1.8`, `U1.4`, `J1.1` etc.) mais pas de métadonnées électriques (voltage/current) sur ces pins.

## 6) Confirmation périmètre LOT4 (dit / non dit)

**Dit explicitement:**
- Entrée: pins validés + design state.
- Sortie: pins enrichis dans pipeline NET/M2.
- Preuve: diff code + tests + preuve runtime.
- Intégration additive (L76). A1/A6 non validés.
- Cible dette: `D-NET-PIN-DATA-ABSENT`.

**Ne dit PAS explicitement (à arbitrer):**
- Sens exact de "enrichis dans pipeline NET/M2": enrichir `DESIGN1`/net pins? enrichir réponse generate-nets? enrichir validation netlist? charger pins-validated.json côté route/engine?
- Fichiers à modifier (generate-nets route? design-engine? nouveau module d'enrichissement? les deux?).
- Format d'enrichissement dans les nets (ajouter `electrical`/`voltage_limits` sur chaque pin net? objet séparé?).
- Comment gérer C1/C2/D1 sans pins (unknown) dans l'enrichissement.
- Si "design state" = état runtime/DB ou seulement DESIGN1 statique.
- Comportement quand pins-validated.json absent (fallback unknown, non bloquant).

## 7) Recommandation minimale (pour arbitrage, sans coder)

- LOT4 minimal sûr (additif, sans casser): créer un loader/util `loadValidatedPins(projectId)` qui lit `data/rag-electrical/<projectId>/pins-validated.json` (ou preuve), puis enrichit la structure pins de sortie NET/M2 avec métadonnées électriques quand disponibles (U1/LDO), sinon `unknown/needs_review` explicite (C1/C2/D1).
- Intégration additive: ne pas modifier la logique de génération de nets; ajouter un champ `electrical`/`pinKnowledge` aux réponses/structures.
- Ne pas dupliquer `searchRag` (D-RAG-DUP). Ne pas ajouter endpoint/table (A1/A6).
- Clôture `D-NET-PIN-DATA-ABSENT`: **non** (C1/C2/D1 unknown; valeurs U1/LDO restent needs_review, pas verified). Peut passer à "partiellement résolu (LOT4 intégré)" au mieux.

## Verdict

**VERT (lecture seule).** LOT4 est défini au niveau spec (entrée/sortie/preuve/cible), mais le mécanisme d'intégration NET/M2 exact n'est pas spécifié — arbitrage coordinateur requis avant prompt code. Aucune modification effectuée.
