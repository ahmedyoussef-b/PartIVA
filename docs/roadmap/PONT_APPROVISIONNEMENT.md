# Spécification — Pont d'approvisionnement RAG / Règles

**Date :** 2026-12-15  
**Statut :** Spécification (docs uniquement, pas de code)  
**Auteur :** IA interne (exécution O3) — validation coordinateur requise

## 1. Objectif

Définir le pipeline d'approvisionnement qui collecte des sources techniques hétérogènes, les normalise, les enrichit, les route et les indexe pour :
- la base relationnelle (règles d'art / références / catalogue composants) ;
- la base vectorielle RAG (`rag_cdc`, `rag_spec`, et extensions futures).

But : fournir des données traçables pour M1/M2/M3/M4 et le chantier Electrical Knowledge (`D-NET-PIN-DATA-ABSENT`).

## 2. Architecture (5 couches)

Pipeline en 5 couches (référencé ETAT_COURANT / v8.40) :

1. **Collecteur** — récupère les sources (PDF, HTML, Markdown, dépôts GitHub, exports API) avec métadonnées de provenance.
2. **Normaliseur** — convertit en format interne commun (texte/sections/métadonnées), nettoie, découpe.
3. **Enrichisseur** — extrait champs structurés (règles, contraintes, attributs composants/pins), ajoute tags/catégories.
4. **Routeur** — oriente les objets vers la cible : relationnel (règles/catalogue) ou vectoriel (chunks RAG) ou les deux.
5. **Indexeur** — persiste/indexe (Prisma relationnel + index vectoriel JSON/embedding local-hash actuel).

## 3. Sources identifiées (v8.40 / ETAT_COURANT)

Sources web identifiées (17, inventaire v8.40 reporté dans ETAT_COURANT) :
JLCPCB-KiCad-Library, CircuitSnips, TI Application Notes, PCB Parts MCP Server, KiCad Custom DRC, KiCAD-Custom-DRC-Rules-for-JLCPCB, Footprintku AI, Awesome PCB Workflow, Awesome KiCad Projects, pcb-designs (mp-se), AtlasPCB, T/ZSA 304-2025, IPC Standards, DigiKey, Octopart, Mouser, Archive Team, FireFish, KiCad Documentation.

Règle : aucune source supplémentaire inventée sans décision/traçabilité. Pour chaque ingestion : URL/source, date de collecte, type, licence/conditions si disponible, hash.

## 4. Tables Prisma cibles (planifiées, non créées par cette spec)

Tables relationnelles planifiées (ETAT_COURANT) :
- `Rule`
- `RuleCategory`
- `RuleApplication`
- `RuleValidation`
- `CdcReference`
- `ComponentCatalog`

Table vectorielle existante/cible :
- `chunks` (vectoriel) / stockage RAG actuel JSON+embedding (implémentation actuelle à respecter).

Note : A6 non validé — création de tables Prisma = lot futur soumis à décision/validation.

## 5. Scripts cibles (planifiés)

- `collector.ts`
- `normalizer.ts`
- `enricher.ts`
- `router.ts`
- `indexer.ts`
- `pipeline.ts`

Implémentation future additive ; cette spec ne crée pas ces scripts.

## 6. Format de règle structurée (cible)

```json
{
  "rule_id": "R-IPC-...",
  "category": "clearance|trace_width|annular_ring|thermal|electrical|assembly|...",
  "component": "generic|U1|LDO|...",
  "target": "net|pin|footprint|board|...",
  "constraint": {
    "field": "voltage_limits.max_v",
    "op": "<=",
    "value": 5.5,
    "unit": "V"
  },
  "priority": "high|medium|low",
  "source": {
    "name": "...",
    "locator": "page/section/table",
    "url": "...",
    "collected_at": "YYYY-MM-DD"
  },
  "verification_status": "verified|needs_review"
}
```

## 7. Flux vers RAG / Electrical Knowledge

- Datasheet/notes applicatives -> Collecteur/Normaliseur -> chunks `rag_spec` + extraction pin/règles.
- CDC/règles projet -> chunks `rag_cdc`.
- Règles d'art -> tables `Rule*` + éventuellement chunks RAG.
- Résultats d'extraction électrique -> candidats Electrical Knowledge (jamais de valeur inventée).

## 8. Risques

- Licences/redistribution des datasheets.
- Qualité OCR/PDF variable.
- Dérive schéma (RAG JSON actuel vs tables Prisma futures).
- Coût/latence d'indexation.
- Duplication contenu (lien `D-RAG-DUP` à respecter).

## 9. Critères d'acceptation (spécification)

- 5 couches décrites. ✅
- Sources v8.40 référencées sans invention. ✅
- Tables/scripts/formats cibles décrits. ✅
- Dépendances et risques explicités. ✅

## 10. Critères d'acceptation (lots code futurs)

- Un lot = une couche ou une tranche verticale testable.
- Preuve brute par lot (manifest, counts, échantillons, tests).
- Aucune création de table Prisma sans décision A6 validée.
- Aucune valeur inventée.
