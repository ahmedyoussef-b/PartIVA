# MGF-E3-a - Règles de qualité (code + tests)

Date: 2026-12-16
HEAD avant lot: e75892d docs(preuves): MGF Phase E.3 spec lecture
Projet référence: cmxcgfelq00002ofc4sty18if

## E3-1 - Spec/ROADMAP (extrait brut)
- Extrait sauvegardé: `docs/sessions/preuves/2026-12-15/MGF-PHASE-E3/roadmap-extract.md` (ROADMAP 703-713).
- Domaines explicitement nommés par ROADMAP:711: regroupement fonctionnel, séparation thermique, fiduciaux globaux/locaux, routabilité HPWL affinée, cache MGF, feedback loop.
- Ambiguïté signalée: #5/#7/#8/#11/#18/#20 listés mais #5/#7/#8/#11 ont d'autres sens ailleurs dans le roadmap; #18/#20 non détaillés. **Périmètre implémenté = 6 domaines explicitement nommés (pas d'invention).**

## E3-2 - Module
- `src/lib/pcb/quality-rules.ts`: `QualityRuleResult`, `QualityEvaluation`, 6 checks + `evaluateQualityRules`, HPWL (`computeHpwlMm`), cache MGF (clé SHA256, Map mémoire), feedback loop (JSONL file-only `mgf-feedback.jsonl`).
- Comportement no-invention: tags/données absentes => `needs_review=true` + `basis` explicite.

## E3-3 - Tests
Commande:
`.\node_modules\.bin\vitest.cmd run src/lib/pcb/quality-rules.test.ts --reporter=verbose`
Résultat: **15/15 PASS**.

## E3-4 - Intégration
- `src/app/api/pcb/flux/place-component/route.ts`: import + appel best-effort `evaluateQualityRules(state, design, projectId)`, réponse JSON expose `qualityRules` (additif).

## E3-5 - Preuve runtime (script direct, design chargé)
Commande:
`.\node_modules\.bin\tsx.cmd docs/sessions/preuves/2026-12-15/MGF-PHASE-E3/_runtime_eval.mjs` => `runtime.json`
`designLoaded=true` (état réel cmxcgfelq00002ofc4sty18if).

| Règle | Résultat | Détail |
|---|---|---|
| regroupement_fonctionnel | ok=false, needs_review=true | tags analogique/numérique insuffisants |
| separation_thermique | ok=false, needs_review=true | aucune source thermique identifiée par heuristique |
| fiduciaux_globaux_locaux | ok=false, needs_review=true | aucun fiducial détecté |
| routabilite_hpwl_affinee | ok=true, needs_review=false | **HPWL total 243.05 mm** (seuil heuristique 500 mm) |
| cache_mgf | ok=true, needs_review=false | miss puis clé déterministe `50fcbbd6383d03d9` |
| feedback_loop | ok=true, needs_review=false | file-only, 0 entrée pour projet |

## E3-6 - D-MGF-DECOUPLING-DISTANCE
- Vérification: `checkFunctionalGrouping` calcule distance de centroïdes analogique/numérique; il ne vérifie PAS C2-U1 <=5mm (règle E.1 design-rules).
- **Conclusion: NON COUVERTE par MGF-E3-a.** `D-MGF-DECOUPLING-DISTANCE` reste Active.

## E3-7 - Non-régression + typecheck
- `.\node_modules\.bin\vitest.cmd run src/lib/pcb src/lib/cdc --reporter=dot` => **62 fichiers / 608 tests PASS, EXIT 0**.
- `npm run typecheck` => **EXIT 0**.

## E3-8 - Docs/dettes
- `DETTES.md`: ajout `D-MGF-E3-RULES-NON-PROUVE` (Moyenne), `D-MGF-E3-RULES-FILE-ONLY` (Basse), `D-MGF-E3-NOMMAGE-COLLISION-NET` (Basse). `D-MGF-DECOUPLING-DISTANCE` maintenue.
- `ROADMAP_EVOLUTION.md`: ligne E.3 mise à jour + section MGF-E3-a.
- `ETAT_COURANT.md`: MGF-E3-a clos, prochaine étape MGF = backlog axes 6-10 v8.40 (lot séparé) + C3 UI manuelle.

## Verdict global
**VERT AVEC RÉSERVES**: 6 domaines nommés implémentés + 15 tests PASS + intégration route + preuve runtime (design chargé) + 608 tests PCB/CDC PASS + typecheck EXIT 0.

Réserves:
- #11/#18/#20 non mappés (ambiguïté roadmap) — non inventés.
- regroupement/thermique/fiduciaux en needs_review sur état réel (données/tags absents).
- HPWL calculé (243.05mm) mais seuil heuristique (500mm) à réétalonner.
- Pas de preuve UI/canvas.
- `D-MGF-DECOUPLING-DISTANCE` non couverte.

## Ce que je ne fais pas
- Pas de nouvelle route/table Prisma.
- Pas de clôture `D-MGF-DECOUPLING-DISTANCE`.
- Pas d'invention mapping #11/#18/#20.
- Pas de validation UI/canvas.
- A1-A7 non présentés comme validés.
