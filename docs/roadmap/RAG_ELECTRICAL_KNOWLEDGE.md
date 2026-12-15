# Spécification — RAG / Electrical Knowledge (Module 02)

**Date :** 2026-12-15  
**Statut :** Spécification (docs uniquement, pas de code)  
**Auteur :** IA interne (exécution CDC-2/O3) — validation coordinateur requise

## 1. Objectif

Débloquer `D-NET-PIN-DATA-ABSENT` (Haute) en enrichissant les pins/composants avec des caractéristiques électriques vérifiables (tension, courant, type électrique, contraintes), extraites de sources fiables (datasheets/catalogues) via le RAG local et le pont d'approvisionnement.

Cible minimale (preuve attendue lors des lots code futurs) :
- U1 (NE555) : pins avec `voltage_limits` / `current_limits` / `electrical_type` non-null **ou** `needs_review` explicite documenté.
- C1/C2 : pins 2, caractéristiques pertinentes (tension nominale/max) non-null ou `needs_review`.
- D1 : pins 2, caractéristiques pertinentes (If/Vf/VR) non-null ou `needs_review`.
- LDO/régulateur (si présent au contexte) : idem.

**Aucune valeur inventée** : absence de donnée = `null` + `needs_review` + `source_references` vide/explicite.

## 2. Contexte existant (prouvé)

- RAG local opérationnel : `searchRag` (`src/lib/rag/store.ts`), stockage JSON + embedding local-hash (256 dims).
- Corpus actuel (état connu) : 38 docs (cdc 9 / fab 15 / spec 14).
- RAG branché en M1 (`analyze/route.ts`, `rag_cdc`) et M2 (`requirements/compile/route.ts`, `rag_spec`) — CDC-2.
- RAG déjà utilisé en M3 (`design-engine.ts`) et M4 (`generate-nets/route.ts`).
- Dette cible : `D-NET-PIN-DATA-ABSENT` (Haute) — `voltage_limits/current_limits` null partout.
- Dettes liées : `D-RAG-ELK-SPEC-NON-EMIS` (cette spec), `D-RAG-PONT-NON-EMIS` (spec pont).

## 3. Sources (inventaire à confirmer)

Sources web identifiées en v8.40 (référentiel projet, non recopié intégralement ici hors repo) :
JLCPCB-KiCad-Library, CircuitSnips, TI Application Notes, PCB Parts MCP Server, KiCad Custom DRC, KiCAD-Custom-DRC-Rules-for-JLCPCB, Footprintku AI, Awesome PCB Workflow, Awesome KiCad Projects, pcb-designs (mp-se), AtlasPCB, T/ZSA 304-2025, IPC Standards, DigiKey, Octopart, Mouser, Archive Team, FireFish, KiCad Documentation.

Règle : ne pas ajouter de source non tracée. Toute source utilisée par un lot code doit être enregistrée avec provenance (URL, date, licence/conditions, hash/contenu).

## 4. Format cible (enrichissement pin)

Champs minimaux par pin (extension additive, compatible inconnu=`null`) :

```json
{
  "pin_id": "U1.8",
  "component_ref": "U1",
  "pin_number": "8",
  "pin_name": "VCC",
  "electrical_type": "power_in",
  "voltage_limits": { "min_v": null, "max_v": null, "nominal_v": null },
  "current_limits": { "min_a": null, "max_a": null, "nominal_a": null },
  "source_references": [
    { "source": "datasheet", "ref": "...", "locator": "page/table", "confidence": "high|medium|low" }
  ],
  "verification_status": "verified|needs_review|unknown",
  "notes": ""
}
```

Contraintes :
- `null` si non prouvé.
- `needs_review` si extrait mais ambigu/contradictoire.
- `source_references` obligatoire quand une valeur non-null est posée.
- Pas de valeur inventée.

## 5. Pipeline (lots code futurs, séquentiels)

| Lot | Nom | Entrée | Sortie | Preuve |
|---|---|---|---|---|
| RAG-ELK-LOT1 | Collecte datasheets | références composants (U1/C1/C2/D1/LDO) | documents bruts + métadonnées provenance | manifest fichiers/hash/source |
| RAG-ELK-LOT2 | Extraction structurée | datasheets/texte | candidats pin électriques (JSON) | extrait brut + JSON + tests |
| RAG-ELK-LOT3 | Validation/résolution conflits | candidats | pins validés/needs_review | rapport conflits + tests |
| RAG-ELK-LOT4 | Enrichissement pin (intégration) | pins validés + design state | pins enrichis dans pipeline NET/M2 | diff code + tests + preuve runtime |
| RAG-ELK-LOT5 | Preuve circuit réel | projet test | U1/C1/D1 non-null ou needs_review tracé | capture brute + état persisté |

## 6. Dépendances

- Pont d'approvisionnement (spec séparée `PONT_APPROVISIONNEMENT.md`) pour collecte/normalisation/indexation.
- RAG local (`searchRag`) pour récupération.
- Module 02 Electrical Knowledge (modèle pin/constraints) — intégration additive.
- A1/A6 restent non validés : pas de nouveaux endpoints/tables imposés par cette spec sans décision.

## 7. Risques

- Datasheet absente/inaccessible/licence incompatible -> `unknown/needs_review`.
- Extraction LLM/OCR non fiable -> valeurs contradictoires, faux positifs.
- Unités/conditions différentes (Ta, typ/max) -> nécessité de normalisation explicite.
- Conflit entre sources -> conserver les deux + `needs_review`.

## 8. Critères d'acceptation (spécification)

- Objectif, sources, format, pipeline, dépendances, risques, critères définis. ✅
- Aucune valeur électrique inventée. ✅
- Lien explicite vers `D-NET-PIN-DATA-ABSENT`. ✅

## 9. Critères d'acceptation (lots code futurs)

- U1 pins 8 : `voltage_limits` renseigné ou `needs_review` documenté avec source.
- C1/C2 pins 2 : champs pertinents renseignés ou `needs_review`.
- D1 pins 2 : champs pertinents renseignés ou `needs_review`.
- Chaque valeur non-null a `source_references`.
- Tests + preuve runtime brute.
