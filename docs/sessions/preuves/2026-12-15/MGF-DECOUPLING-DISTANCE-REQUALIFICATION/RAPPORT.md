# MGF D-MGF-DECOUPLING-DISTANCE - Requalification (docs only)

Date: 2026-12-16
Base analyse: `c04a1cf` (`docs/sessions/preuves/2026-12-15/MGF-DECOUPLING-DISTANCE-SPEC/RAPPORT.md`)

## R1 - Dette requalifiée (DETTES.md)
`D-MGF-DECOUPLING-DISTANCE` (Moyenne)
- Statut: **Résolution partielle (2026-12-16)**
- Runtime: pin-à-pin C2.1-U1.8 = **3.606 mm <= 5 mm** (contrainte E.1 satisfaite, preuve V2/analyse c04a1cf)
- DESIGN1 source: C2 (38,8) / U1 (20,20) = centre-à-centre **21.633 mm** (inchangé)
- Dette non close (résiduel référentiel).

## R2 - Nouvelle dette
`D-MGF-DECOUPLING-REFERENTIEL-AMBIGU` (Basse, Active)
- Ambiguïté DESIGN1 source vs runtime / centre-à-centre vs pin-à-pin.
- Condition: décision explicite (DESIGN1 figé vs mis à jour; métrique) puis action doc/code.

## R3 - ETAT_COURANT.md
Ligne MGF mise à jour: dette requalifiée partielle + référence `D-MGF-DECOUPLING-REFERENTIEL-AMBIGU`.

## R4 - ROADMAP_EVOLUTION.md
Section ajoutée: "MGF - Découplage C2-U1 (requalification, 2026-12-16)" (analyse, arbitrage runtime pin-à-pin fait foi, dette requalifiée, nouvelle dette).

## R5 - Preuves git
Voir `git show --stat --oneline HEAD` et `git status --short` après commit.

## Contraintes respectées
- Aucune modification `src/`.
- Pas de clôture de `D-MGF-DECOUPLING-DISTANCE` (requalification seulement).
- Pas d'invention de décision "DESIGN1 figé/mis à jour".

## Verdict
VERT (docs only, requalification tracée, dette ambiguïté tracée).