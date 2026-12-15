# MGF-DIAG-CASCADE-NON-DECLENCHEE (lecture seule)

Date: 2026-12-16
Branche/HEAD au diagnostic: a5c5e16 fix(next): resolve dynamic slug conflict (id vs projectId) - move net-proposals under [projectId]
Contexte: validation HTTP B (ROUGE) - POST /api/pcb/flux/place-component {projectId:"cmxcgfelq00002ofc4sty18if", ref:"U1"} => HTTP 200, U1 35,27.5->35,30.5, cascades=[], R1/R2/C1/C2 inchanges.

## D1 - Localisation code cascade (preuves brutes)

Commande:
`Select-String -Path src/app/api/pcb/flux/place-component/route.ts,src/app/api/pcb/flux/place-optimize/route.ts,src/lib/pcb/place-component.ts,src/lib/pcb/place-cascade.ts,src/lib/pcb/placement-state.ts -Pattern 'cascade|revalidateDependents|cascadeFixed|PIN_GAP|dependent'`

Extraits (chemin:ligne):
- src/app/api/pcb/flux/place-component/route.ts:17: import { revalidateDependents } from '@/lib/pcb/place-cascade';
- src/app/api/pcb/flux/place-component/route.ts:86: const cascades: Array<{...}>
- src/app/api/pcb/flux/place-component/route.ts:179: const cascade = body.ref ? revalidateDependents(state, ref, design) : null;
- src/app/api/pcb/flux/place-component/route.ts:180: if (cascade) state = cascade.state;
- src/app/api/pcb/flux/place-component/route.ts:181: if (cascade?.changed.length) { rationale += ` | cascade: ...` }
- src/app/api/pcb/flux/place-component/route.ts:186: if (cascade) cascades.push(...cascade.changed.map((c) => ({ ...c, movedRef: ref })));
- src/app/api/pcb/flux/place-component/route.ts:193: cascades,
- src/lib/pcb/place-cascade.ts:1: // Correction 2 - cascade de re-validation apres Re-optimiser <ref>.
- src/lib/pcb/place-cascade.ts:55: export function revalidateDependents(state, movedRef, design): CascadeResult
- src/lib/pcb/place-cascade.ts:108: rationale = `cascade_revalidated : ${rule.ref} replacé après déplacement de ${movedRef} (distance pins ${gap?.toFixed(1) ?? '?'} mm > ${rule.maxMm} mm).`

Constat:
- La cascade est implementee dans `src/lib/pcb/place-cascade.ts` (`revalidateDependents`).
- Le seul appel runtime trouve est dans `src/app/api/pcb/flux/place-component/route.ts` (POST, apres markFixed, uniquement quand `body.ref` est present).
- Aucune occurrence de `revalidateDependents/cascade_revalidated/cascade` dans `place-optimize`/`place/batch` via ce grep cible.

## D2 - Cablage sur place-component (preuve brute)

`src/app/api/pcb/flux/place-component/route.ts` (lignes 167-194):
```ts
167:     if (!point) {
168:       point = fallbackPosition(state, ref, { reoptimize: !!body.ref });
169:       rationale = ruleViolation
170:         ? `${ruleViolation} �?" repli dǸterministe : ${ref} positionnǸ �� (${point.xMm}, ${point.yMm}) mm en respectant les composants dǸj�� fixǸs.`
171:         : `Placement dǸterministe de repli (LLM indisponible) : ${ref} positionnǸ dans le plateau 70 �- 55 en fonction des composants dǸj�� fixǸs.`;
172:     }
173: 
174:     const finalScore = source === 'llm' && verdictScore !== null ? verdictScore : 70;
175:     state = markFixed(state, ref, point, finalScore, rationale, !body.ref);
176:     // Re-optimisation : re-valider les fixed dependants (R1/R2/C1/C2 vs U1).
177:     const cascade = body.ref ? revalidateDependents(state, ref, design) : null;
178:     if (cascade) state = cascade.state;
179:     if (cascade?.changed.length) {
180:       rationale = `${rationale} | cascade: ${cascade.changed.map((c) => c.ref).join(',')}`;
181:     }
182:     await setPlacementState(projectId, state);
183:     placed.push({ ref, ...point, score: finalScore, rationale, source });
184:     if (cascade) cascades.push(...cascade.changed.map((c) => ({ ...c, movedRef: ref })));
...
193:     cascades,
```

Constat: la cascade EST appelee sur `place-component` quand `body.ref` est present (cas du test B4: ref="U1"). Hypothese "route non cablee" infirmee pour place-component.

## D3 - Seuil/condition de declenchement (preuve brute)

`src/lib/pcb/place-cascade.ts` (extraits):
```ts
export const U1_DEPENDENCIES: DependencyRule[] = [
  { ref: 'R1', pin: '2', movedPin: '7', maxMm: 10 },
  { ref: 'R2', pin: '1', movedPin: '7', maxMm: 10 },
  { ref: 'C1', pin: '1', movedPin: '6', maxMm: 10 },
  { ref: 'C2', pin: '1', movedPin: '8', maxMm: 5 },
];

...
if (movedRef.trim().toUpperCase() !== 'U1') return result; // seulement U1
...
const gap = pinDistanceBetween(toCandidate(dep), rule.pin, toCandidate(moved), rule.movedPin, design);
if (gap !== null && gap <= rule.maxMm) continue; // PAS DE REPOSITION si distance <= seuil
...
result.violations.push(...)
... calcule targetPin/base/options ...
result.state = markFixed(result.state, rule.ref, point, 70, rationale, false);
result.changed.push(...)
```

`src/lib/pcb/design-rules.ts`:
```ts
export function pinDistanceBetween(...) : number | null {
  const oa = pinOffsetFromDesign(design, a.ref, pinA);
  const ob = pinOffsetFromDesign(design, b.ref, pinB);
  if (!oa || !ob) return null; // repli centre-a-centre uniquement si offset indisponible
  const ra = rotateOffset(oa, a.rotationDeg ?? 0);
  const rb = rotateOffset(ob, b.rotationDeg ?? 0);
  return Math.hypot(a.xMm + ra.dx - (b.xMm + rb.dx), a.yMm + ra.dy - (b.yMm + rb.dy));
}
```

Calcul manuel (preuves de calcul, base sur offsets `pin-offsets.ts` + coords before/after):
- Offsets: DIP8 U1 pin6=(+3.81,+1.27), pin7=(+3.81,-1.27), pin8=(+3.81,-3.81). Axial pin1=(-3.81,0), pin2=(+3.81,0). C_DISC pin1=(-2.5,0).
- U1 apres move = (35,30.5,rot0).
- R1 (37,26.23,rot0), pin2 abs=(40.81,26.23), U1 pin7 abs=(38.81,29.23) => distance=sqrt((2)^2+(-3)^2)=3.606mm <= 10mm.
- R2 (40.81,30.04,rot90), pin1 offset rotated 90 => (0,-3.81), abs=(40.81,26.23), U1 pin7 abs=(38.81,29.23) => 3.606mm <= 10mm.
- C1 (43.31,28.77,rot0), pin1 abs=(40.81,28.77), U1 pin6 abs=(38.81,31.77) => 3.606mm <= 10mm.
- C2 (43.31,23.69,rot0), pin1 abs=(40.81,23.69), U1 pin8 abs=(38.81,26.69) => 3.606mm <= 5mm.

Conclusion D3: avec les coordonnees actuelles, les 4 dependants sont DANS les seuils apres le deplacement U1 (+3mm Y). La fonction retourne donc `changed=[]` (continue sur chaque regle). Ce comportement est coherent avec le code et explique `cascades=[]`.

## D4 - Chemin fallback / source LLM (preuve brute)

Code route (D2): LLM tente d'abord; si verdict accepte => source llm; sinon `ruleViolation` pose mais `point` reste null; en catch ou si !point => `fallbackPosition(...)` + source reste fallback. Donc un appel LLM peut avoir lieu (log usage gemini observe en B4) mais la reponse finale etre fallback si verdict rejete ou parsing/echec logique.

Cascade: appelee APRES markFixed, independamment de source (ligne 177). Donc fallback n'empeche PAS la cascade.

Conclusion D4: hypothese "fallback ne cascade pas" infirmee par code. Incoherence "log LLM usage + source fallback" expliquee par chemin "LLM appele mais verdict/point non retenu -> repli fallback".

## D5 - Commit 8e32187 (preuve brute)

`git show --stat --oneline 8e32187`:
- src/app/admin/pcb/[projectId]/workflow/workflow-steps.tsx (2 +-)
- src/app/api/pcb/flux/place-component/route.ts (+18/-?)
- src/lib/pcb/design-rules.ts (6 +-)
- src/lib/pcb/place-cascade.ts (nouveau, +114)
- src/lib/pcb/place-cascade.test.ts (+79)
- src/lib/pcb/place-component.ts (+69/-26)
- src/lib/pcb/placement-state.test.ts
- src/lib/pcb/place-component.test.ts

Diff cle (route): ajout import revalidateDependents; `fallbackPosition(state, ref, { reoptimize: !!body.ref })`; appel cascade uniquement si `body.ref`; push cascades dans reponse.
Diff cle (place-cascade): nouvelle fonction; seuil = `gap !== null && gap <= rule.maxMm` => skip; sinon repositionne a ~2mm du pin cible (offset options +2/0/-2/base) puis `markFixed` + `changed.push`.

Constat: le correctif a bien cable la cascade sur `place-component` (route testee en B4), pas sur place-optimize/batch.

## D6 - Hypotheses classees

| Hypothese | Verdict | Preuve |
|---|---|---|
| H1. Seuil de declenchement non atteint (dependants deja dans seuil) | **CONFIRMEE (cause principale du comportement observe)** | Code skip si `gap !== null && gap <= maxMm`. Calcul manuel avec coords before/after + offsets pin-offsets.ts: distances apres move = 3.606mm pour R1/R2/C1 (max 10) et C2 (max 5) => aucun depassement. API renvoie `cascades=[]`. |
| H2. Cascade non appelee sur place-component | **INFIRMEE** | route.ts:177 appelle `revalidateDependents` quand `body.ref` present; B4 a passe ref="U1". |
| H3. Fallback local ne cascade pas | **INFIRMEE** | cascade executee apres markFixed, hors branche source LLM/fallback (route.ts:175-184). |
| H4. Correctif 8e32187 cible une autre route | **PARTIELLEMENT INFIRMEE / NUANCE** | 8e32187 modifie bien `place-component/route.ts` (route testee). Il ne modifie pas place-optimize/place/batch; mais ce n'est pas la cause du ROUGE B4. |

## Cause racine (factuelle)

Le comportement ROUGE C2/C5 de B4 est explique par la logique actuelle de `revalidateDependents`: elle ne repositionne un dependant que si `pinDistanceBetween(...) > maxMm` (ou distance null). Dans l'etat teste, apres `U1.y 27.5->30.5`, les dependants R1/R2/C1/C2 sont deja a ~3.61mm des pins cibles U1 (<= 10mm / <= 5mm), donc aucun `changed` n'est produit et `cascades=[]`.

Ce n'est pas un "non-declenchement" du code de cascade; c'est un "declenchement sans repositionnement" car condition non satisfaite.

## Anomalies secondaires observees (preuves)

1. **Rationales stale/mensongeres dans state**: before.json contient deja pour R1/R2/C1/C2 `cascade_revalidated... distance pins 36.0/38.8/36.5/34.1 mm > 5/10 mm` alors que la geometrie calculee des memes coords donne ~2.0mm avant move (et ~3.61mm apres). Cela contredit les rationales stockees. Cause probable a investiguer (mauvais mapping pin/ref, anciennes coords avant normalisation, ou rationale ecrite sans correspondre au calcul reel) - NON PROUVE.
2. **Incoherence source fallback vs log LLM**: B4 montre log `[LLM:usage] gemini-3.5-flash-lite total=1285` mais reponse `source:"fallback"` / "LLM indisponible". Explique possible par verdict rejete apres appel LLM (voir D4), mais message "LLM indisponible" est trompeur - NON PROUVE.
3. **C3 non verifiable** (pas de bbox/canvas).

## Ce que cela implique (sans corriger)

- Si le critere metier attendu est "recalculer les dependants a ~2mm a chaque re-optimisation U1", la condition actuelle (`> maxMm` seulement) est insuffisante.
- Si le critere metier est "recalculer seulement en cas de violation", alors B4 n'est pas un cas de violation et le test attendu C2/C5 est mal cible.
- Avant correction: arbitrer le critere metier (repositionner toujours les dependants de U1 lors d'une re-optimisation U1, ou seulement si seuil depasse). Puis ajouter preuve/UI ou test unitaire ciblant le cas "U1 bouge mais dependants restent dans seuil" vs "dependants hors seuil".

## Aucune modification de code effectuee.
