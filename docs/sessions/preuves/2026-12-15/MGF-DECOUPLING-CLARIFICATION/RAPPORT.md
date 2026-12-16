# MGF-DECOUPLING-CLARIFICATION — Rapport (docs only)

Date: 2026-12-16
Branche: `master`

## Objet

Clarifier le référentiel découplage C2-U1 (DESIGN1 source vs runtime) et clore `D-MGF-DECOUPLING-DISTANCE` + `D-MGF-DECOUPLING-REFERENTIEL-AMBIGU`.

## Décision (arbitrage coordinateur, actée)

- **Runtime fait foi** (pin-à-pin). Contrainte E.1 satisfaite en runtime: C2.1-U1.8 = **3.606 mm <= 5 mm** (preuve V2/diag cascade).
- **DESIGN1 source = état initial figé** (conception initiale, centre-à-centre 21.63 mm, non mis à jour par le flux MGF). Pas de mise à jour source.

## Dettes

| Dette | Avant | Après | Preuve |
|---|---|---|---|
| `D-MGF-DECOUPLING-DISTANCE` (Moyenne) | Résolution partielle | **Close** (2026-12-16) | runtime pin-à-pin 3.606mm <= 5mm; DESIGN1 source figé |
| `D-MGF-DECOUPLING-REFERENTIEL-AMBIGU` (Basse) | Active | **Close** (2026-12-16) | référentiel clarifié (runtime fait foi, DESIGN1 figé) |

## Fichiers modifiés

- `docs/etat/DETTES.md` — entrées des 2 dettes mises à jour (close + décision).
- `docs/etat/ETAT_COURANT.md` — récap session + ligne MGF découplage mises à jour.
- `docs/roadmap/ROADMAP_EVOLUTION.md` — section "MGF — Découplage C2-U1 clarification (2026-12-16)" ajoutée.

## Preuves existantes (référencées, non modifiées)

- `docs/sessions/preuves/2026-12-15/MGF-DECOUPLING-DISTANCE-SPEC/RAPPORT.md` (`c04a1cf`)
- `docs/sessions/preuves/2026-12-15/MGF-VALIDATION-HTTP-V2/` (preuve runtime V2)
- `docs/sessions/preuves/2026-12-15/MGF-DIAG-CASCADE/` (analyse pin-à-pin)

## Verdict

**PASS (docs only).** Ambiguïté clarifiée, 2 dettes closes, aucun code métier modifié.