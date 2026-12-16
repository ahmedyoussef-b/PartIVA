# MGF-RATIONALES-FIX — Rapport (code + tests)

Date: 2026-12-16
Projet: `cmxcgfelq00002ofc4sty18if`
Dette: `D-MGF-RATIONALES-STALE` (Basse)

## Objet

Option A (minimale) : quand le cascade constate un dépendant déjà conforme (`gap <= seuil`), rafraîchir la rationale avec la distance courante au lieu de laisser un message stale.

## Cause (rappel diag)

`place-cascade.ts:74-75` calculait le gap puis faisait `continue` si conforme, sans rafraîchir la rationale. La rationale écrite lors d'un repositionnement (L104) contenait le gap pré-repositionnement. Résultat: message stale/incohérent après un move ultérieur.

Preuve diag: `docs/sessions/preuves/2026-12-15/MGF-RATIONALES-DIAG/RAPPORT.md` (`caeb27f`).

## Code (RF-2)

Fichier: `src/lib/pcb/place-cascade.ts`

Avant (L74-75):
- `const gap = pinDistanceBetween(toCandidate(dep), rule.pin, toCandidate(moved), rule.movedPin, design);`
- `if (gap !== null && gap <= rule.maxMm) continue;`

Après:
- si `gap !== null && gap <= rule.maxMm`: calcule rationale conforme `cascade_revalidated : ${ref} conforme (distance pins ${gap.toFixed(1)} mm <= ${rule.maxMm} mm).`
- si rationale différente: met à jour le composant dans l'état + push un `CascadeChange` (from==to, rationale) + `continue`.
- si identique: `continue` sans churn.

Pas de changement du calcul de distance (`pinDistanceBetween` inchangé). Pas de changement du repositionnement.

## Test (RF-3)

`src/lib/pcb/__tests__/place-cascade.test.ts` (1 test)
- Cas: U1 fixé à (35,30.5), dépendants R1/R2/C1/C2 positionnés proches (gap réel ~3.6mm) mais avec rationales stale "36.0/38.8/36.5/34.1 mm > seuil".
- Attendu: rationales rafraîchies en `conforme ... <= seuil`, gap < 5mm, positions inchangées.
- Résultat: **1 passed**.

## Preuve runtime (RF-4, sans mutation du state réel)

Script direct (tsx, no write): lecture `data/pcb-flux/cmxcgfelq00002ofc4sty18if/placement-state.json` + design réel, `revalidateDependents(state,'U1',design)` en mémoire.

Before (rationales réelles persistées, stale/diverses):
- R1: "Placement déterministe de repli..." (pas de distance cascade)
- R2: "Placement déterministe de repli..."
- C1: "...repli déterministe..." (congestion/HPWL)
- C2: "design_rule_violated: decoupling_distance — Decouplage : C2.1 a 8.5 mm de U1.8 (max 5 mm)..." (stale)

After (en mémoire, fix appliqué):
- R1: `cascade_revalidated : R1 conforme (distance pins 8.1 mm <= 10 mm).`
- R2: `cascade_revalidated : R2 conforme (distance pins 2.0 mm <= 10 mm).`
- C1: `cascade_revalidated : C1 conforme (distance pins 5.2 mm <= 10 mm).`
- C2: `cascade_revalidated : C2 conforme (distance pins 1.0 mm <= 5 mm).`
- changed: [R1,R2,C1,C2], violations: []

Preuve: `docs/sessions/preuves/2026-12-15/MGF-RATIONALES-FIX/runtime.json`.

## Non-régression / typecheck (RF-5)

- `vitest run src/lib/pcb src/app/api/pcb src/lib/rag` => **83 files / 782 tests PASS**.
- `npm run typecheck` => **EXIT 0**.
- Transparence: premier typecheck a échoué (TS2345: `push(rule.ref)` string vs `CascadeChange`) — corrigé immédiatement (push objet CascadeChange from==to), typecheck rerun EXIT 0.

## Dette / état (RF-6)

- `D-MGF-RATIONALES-STALE` -> **Close** (2026-12-16, Option A).
- `ETAT_COURANT.md` mis à jour.

## Verdict

**PASS** (fix minimal, test OK, preuve runtime no-write OK, non-régression OK, typecheck OK).