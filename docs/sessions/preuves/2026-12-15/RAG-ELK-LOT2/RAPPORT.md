# RAG-ELK-LOT2 — Extraction tensions/courants/types (déterministe)

Date: 2026-12-16
Spec: `docs/roadmap/RAG_ELECTRICAL_KNOWLEDGE.md` §4-5 (LOT2)
Arbitrage: extraction déterministe uniquement (pas de LLM), stockage JSON, pas Prisma (A6), pas endpoint (A1).

## L2-1 Spec (preuve brute)
Extrait: `docs/sessions/preuves/2026-12-15/RAG-ELK-LOT2/spec-extract.md` (lignes 30-99 de la spec).
Points clés:
- LOT2: Entrée datasheets/texte -> Sortie candidats pin électriques (JSON) -> Preuve extrait brut + JSON + tests.
- Format pin: pin_id, component_ref, pin_number, pin_name, electrical_type, voltage_limits{min/max/nominal_v}, current_limits{min/max/nominal_a}, source_references[], verification_status (verified|needs_review|unknown), notes.
- Contraintes: null si non prouvé; needs_review si ambigu; source_references obligatoire si valeur non-null; **pas de valeur inventée**.

## L2-2 Implémentation
- `src/lib/rag/electrical-knowledge-extract.ts`
  - `extractPinData(datasheetPath, ref, src)` : parsing déterministe regex sur texte datasheet local.
  - `buildPinManifest(refs, manifestLOT1, options)` : agrège par refs, unknown explicite si pas de datasheet LOT1.
  - Types `PinData`, `PinCandidate`, `PinManifest`.
  - Règle: aucune valeur non-null sans source_reference; valeurs non prouvées = null.

## L2-3 Tests
`src/lib/rag/electrical-knowledge-extract.test.ts` — **5/5 PASS**
- NE555 (U1): 8 pins, VCC min 4.5 / max 16V, OUT max 0.225A, source_references présentes, verification_status needs_review.
- AMS1117 (LDO): VIN max 18V, VOUT Iout max 1A, needs_review.
- ref sans datasheet => unknown explicite.
- source_references présentes quand valeur non-null.
- buildPinManifest agrège refs mixtes.

## L2-4 Preuve runtime (`cmxcgfelq00002ofc4sty18if`)
Commande: `npx tsx docs/sessions/preuves/2026-12-15/RAG-ELK-LOT2/_runtime.mjs`
Entrée: manifest LOT1 (`docs/sessions/preuves/2026-12-15/RAG-ELK-LOT1/runtime.json`), refs `U1,C1,C2,D1,LDO`.

Résultat (summary): extracted=0, partial=2, unknown=3, pins=11.

- U1 (NE555, partial, 8 pins): VCC 4.5-16V (power_in), OUT 225mA max (output), GND typed; autres limites null + needs_review; source_references vers datasheet TI NE555 locale.
- LDO (AMS1117, partial, 3 pins): VIN max 18V (power_in), VOUT Iout max 1A (power_out), ADJ/GND needs_review (variante non résolue).
- C1/C2/D1: unknown, pins=0, reason "No local datasheet in LOT1 manifest..." (pas d'invention).

Artefacts:
- preuve: `docs/sessions/preuves/2026-12-15/RAG-ELK-LOT2/runtime.json`
- data (gitignored): `data/rag-electrical/cmxcgfelq00002ofc4sty18if/pins.json`

## L2-5 Non-régression + typecheck
- `vitest run src/lib/pcb src/app/api/pcb src/lib/rag` => **79 files / 767 tests PASS**.
- `npm run typecheck` => EXIT 0.

## L2-6 Docs
- `D-NET-PIN-DATA-ABSENT` (Haute): **partiellement résolu** (reste Active). U1/LDO extraits; C1/C2/D1 unknowns.
- Ajout: `D-RAG-ELK-LOT2-NON-PROUVE` (Moyenne), `D-RAG-ELK-LOT2-EXTRACTION-DETERMINISTE` (Basse).
- ROADMAP/ETAT mis à jour (prochaine étape LOT3).

## L2-7/L2-8 Commit & rapport
Voir git log.

## Limites
- Extraction déterministe regex sur texte PDF bruité: valeurs partielles, `needs_review` (pas verified).
- C1/C2/D1 sans datasheet locale => unknown.
- Pas d'intégration pipeline NET/M2 (LOT4), pas de validation conflits (LOT3), pas d'endpoint/table (A1/A6).

## Verdict
**VERT** (extraction déterministe + tests + preuve runtime + non-régression + typecheck + dettes tracées). `D-NET-PIN-DATA-ABSENT` partiellement résolu, reste active.