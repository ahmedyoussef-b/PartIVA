# SPEC-MOTEUR-GENERATEUR-FLUX (MGF)

**Type :** Spec d'architecture (document de conception — aucun code)
**Version :** 1.0 (proposée)
**Date :** 2026-12-13
**Auteur :** IA interne
**Statut :** À valider par le coordinateur
**Charte :** §9 (la spec précède le code) ; R9/L50 (preuves)

---

## 1. Objet et périmètre

Le **Moteur Générateur de Flux (MGF)** orchestre plusieurs IA autour du CDC technique compilé pour produire, comparer et sélectionner des flux complets `CDC → netlist`, puis pour boucler l'optimisation de placement à chaque validation d'emplacement.

- **Phase A (génération de flux)** : recevoir la compilation technique finale du CDC, la servir à **3 IA différentes**, obtenir **3 flux complets** `CDC → netlist`, puis faire valider par une **IA juge assistée du RAG** le flux le plus pertinent.
- **Phase B (boucle de placement)** : une fois les composantes validées et affichées sur le plateau, une **troisième carte « Validation emplacement »** dans le split droit ordonne au MGF de renvoyer aux 3 IA `{CDC technique, emplacement proposé, ressources RAG}` afin de reproposer une optimisation à **chaque** clic « Valider emplacement ».

**Exclusions** : écriture KiCad (reste aux routes existantes), export Gerber (M4), sourcing/BOM (M2.5), refonte du CDC (M1).

## 2. Briques existantes réutilisées (preuves)

| Brique | Emplacement | Réutilisation |
|---|---|---|
| Pool multi-fournisseurs LLM (9 providers, fallback) | `src/lib/ai/groq-client.ts` L.146-271, `callGroq` L.287 | Sélection de 3 providers distincts + juge |
| Garde budget/coupe-circuit LLM | `src/lib/utils/llm-budget.ts`, `llm-guard.ts` | Un appel MGF = N appels comptés ; refus si budget épuisé |
| Génération DESIGN1 (prompt netlist, validation, fallback déterministe) | `src/lib/pcb/design/design-engine.ts` L.221-301 | Le prompt et `validateLlmNetlist` sont réutilisés comme base |
| Validation netlist | `src/lib/pcb/netlist-validation.ts` (`validateNetlist`) | Filtre de recevabilité des 3 candidats |
| Recherche RAG | `src/lib/rag/store.ts` L.156 (`searchRag`) | Contexte du juge + ressources Phase B |
| Optimisation de placement | `src/lib/pcb/placement.ts` L.804 (`optimizePlacement`), contrats L.888-904 | Optimisation après reproposition |
| Persistance DESIGN1 | `src/lib/pcb/design/design-store.ts` (JSON `data/pcb-designs/`) | Modèle pour la persistance des runs MGF |
| UI workflow | `src/app/admin/pcb/[projectId]/workflow/page.tsx` L.63-88 (`VerticalSplit`, `WorkflowSteps`), `workflow-steps.tsx`, `workflow-preview.tsx` | Cartes du split droit + cartes composantes |

## 3. Phase A — fan-out 3 IA puis sélection RAG

### 3.1 Entrée

- `cdcTechnique` : compilation finale du CDC (source : `CDC2`/`SPEC1` déjà compilés, `requirements/compile/route.ts`).
- `projectId` : pour charger les exigences, le board et le contexte RAG.

### 3.2 Exécution

1. **Trois IA distinctes** : 3 providers choisis par configuration parmi les 9 existants (`PARTIVA_MGF_PROVIDERS=groq,openrouter,mistral`, défaut = 3 premiers disponibles). Chaque provider reçoit **le même** prompt `CDC → netlist JSON` (schéma DESIGN1 `netlist`) et une température basse.
2. **Parallélisme** : `Promise.allSettled` (3 appels simultanés), timeout par appel (60 s par défaut), plafond global (180 s). Aucun retry automatique.
3. **Recevabilité de chaque candidat** : `validateNetlist` + `validateLlmNetlist` (≥3 composants, ≥2 nets, refs uniques, alim/GND, pins connues, `design-engine.ts` L.221-232). Un candidat invalide est conservé pour le rapport mais exclu de la sélection.
4. **Juge RAG** : une IA juge (provider distinct, `temperature 0`) reçoit les candidats recevables + les hits `searchRag('rag_spec', query, 5)` et `searchRag('rag_cdc', query, 3)` (query dérivée du CDC). Elle rend un JSON imposé :
   `{ "scores": [{ "candidateId": "...", "score": 0-100, "rationale": "..." }], "selectedId": "...", "justification": "..." }`.
5. **Sélection** : `selectedId` du juge si présent et recevable ; sinon repli déterministe (score = validité + nombre de hits RAG + statut stock), documenté dans le résultat.

### 3.3 Mode dégradé

- 1 ou 2 providers disponibles : exécution avec les disponibles, champ `degraded: true` et raisons.
- 0 provider disponible ou 3 échecs : `buildFallbackNetlist` (`design-engine.ts` L.38) comme candidat unique, `degraded: true`.
- Juge en échec : sélection déterministe (§3.2.5), `judgeError` renseigné.

## 4. Phase B — boucle de placement pilotée par la carte « Validation emplacement »

### 4.1 Déclencheur

Carte n°3 ajoutée dans le split droit (`WorkflowSteps`) après la carte composantes, label « Validation emplacement » (anchor `workflow-card-placement`). Bouton **« Valider emplacement »** (testid `workflow-placement-btn`).

### 4.2 Boucle

À chaque clic :

1. Construire le contexte `{ cdcTechnique, placementPropose, ragResources }` :
   - `placementPropose` = placement courant (`Design1.placement`, composantes validées et affichées, cf. render board) ;
   - `ragResources` = `searchRag('rag_spec', '<signaux du board> placement clearance thermal', 4)` + `searchRag('rag_cdc', ...)`.
2. Le MGF renvoie ce contexte aux **3 IA** → chacune repropose un placement (positions/rotations par référence).
3. `optimizePlacement` (`placement.ts` L.804) est appliqué à chaque proposition pour obtenir un placement réalisable (cadre, chevauchements, nets).
4. Une carte affiche la proposition retenue : index `Proposition #n`, score, provider, citations RAG, et boutons « Appliquer » / « Re-proposer ».
5. **Boucle bornée** : `n` max 10 par projet (au-delà, bouton désactivé) ; historique des propositions conservé.

### 4.3 Application

- « Appliquer » met à jour `Design1.placement.components` (via `design-store`) et déclenche `pcb:board-refresh`.
- **Aucune écriture KiCad** dans ce lot : l'écriture plateau reste l'action existante « Valider et placer dans KiCad ».

## 5. Contrats de données

```ts
type MfgProvider = 'groq' | 'cerebras' | 'together' | 'deepinfra' | 'mistral' | 'sambanova' | 'openrouter' | 'google' | 'gemini' | 'openai';

interface MfgNetlistCandidate {
  id: string;                 // ex. 'cand-1'
  provider: MfgProvider;
  model: string;
  netlist: Design1['netlist'];
  valid: boolean;
  validationErrors: string[];
  ragHitCount: number;
  score?: number;             // note du juge (0-100)
  rationale?: string;
  error?: string;
}

interface MfgGenerateResult {
  runId: string;
  projectId: string;
  generatedAt: string;
  candidates: MfgNetlistCandidate[];
  selectedId: string | null;
  justification: string;
  judgeError?: string;
  degraded: boolean;
  degradedReasons: string[];
}

interface MfgPlacementProposal {
  index: number;              // 1..10
  provider: MfgProvider;
  components: Array<{ ref: string; xMm: number; yMm: number; rotationDeg: number }>;
  costBefore: number;
  costAfter: number;
  ragCitations: string[];
}

interface MfgPlacementResult {
  runId: string;
  projectId: string;
  proposals: MfgPlacementProposal[];
  selectedIndex: number | null;
  degraded: boolean;
}
```

## 6. Routes API

| Route | Méthode | Corps | Réponse |
|---|---|---|---|
| `/api/pcb/flux/generate` | POST | `{ projectId }` | `200 { ok, result: MfgGenerateResult, durationMs }` / `4xx { ok:false, error, stage }` |
| `/api/pcb/flux/place` | POST | `{ projectId, runId? }` | `200 { ok, result: MfgPlacementResult, durationMs }` |
| `/api/pcb/flux/apply` | POST | `{ projectId, runId, proposalIndex }` | `200 { ok, applied, placement }` |
| `/api/pcb/flux/status` | GET | `?projectId=` | `200 { ok, runs: [...] }` (historique, borné) |

Persistance : fichiers JSON `data/pcb-flux/<projectId>/<runId>.json` (même approche que `design-store.ts`), **aucune migration Prisma** en v1.

## 7. UI

- `workflow-steps.tsx` : nouvelle carte « Validation emplacement » (n°3) après les composantes ; bouton « Valider emplacement » → POST `/api/pcb/flux/place`, affichage `Proposition #n`, `score`, provider, citations, boutons « Appliquer » / « Re-proposer » ; désactivation pendant l'appel (même règle que les autres boutons).
- `workflow-preview.tsx` : indication du run sélectionné et de son score à côté des cartes composantes.
- Aucun nouveau champ obligatoire en base ; l'état vit en fichiers + `PcbLiveState` existant.

## 8. Configuration, coûts et garde-fous

- `PARTIVA_MGF_PROVIDERS` (liste ordonnée, 3 premiers utilisés) ; `PARTIVA_MGF_JUDGE_PROVIDER` ; `PARTIVA_MGF_TIMEOUT_MS` (défaut 60 000/appel) ; `PARTIVA_MGF_MAX_PROPOSALS` (défaut 10).
- Chaque appel passe par `llm-guard`/`llm-budget` : un run MGF consomme jusqu'à 4 appels (3 IA + 1 juge) en Phase A, 3 en Phase B. Refus explicite si budget épuisé.
- Aucune clé côté client ; tout est serveur.
- Logs `[MGF][GENERATE]`, `[MGF][JUDGE]`, `[MGF][PLACE]` sans secret.

## 9. Modes dégradés (récapitulatif)

| Situation | Comportement |
|---|---|
| < 3 providers | exécution partielle, `degraded: true` |
| 3 échecs | fallback déterministe unique, `degraded: true` |
| juge en échec | sélection déterministe, `judgeError` |
| RAG indisponible | contexte vide, sélection sur validité seule |
| budget LLM épuisé | erreur 429 explicite, aucun appel |
| > 10 propositions | bouton désactivé, historique conservé |

## 10. Tests prévus

**Unitaires** (vitest, mocks LLM/RAG) :
1. `runMfgGenerate` : 3 providers mockés → 3 candidats, juge sélectionne `cand-2`.
2. Candidat invalide (`validateLlmNetlist` échoue) exclu de la sélection.
3. 1 provider disponible → `degraded: true`, 2 raisons.
4. Juge en échec → sélection déterministe, `judgeError` renseigné.
5. `runMfgPlace` : 3 propositions, `optimizePlacement` appliqué, index incrémental.
6. Boucle bornée : index 10 → refus `MAX_PROPOSALS`.
7. `applyProposal` : `Design1.placement.components` mis à jour, board d'origine inchangé hors placement.

**E2E** (Playwright, skip si providers absents) : carte « Validation emplacement » visible, clic → proposition affichée, appliquer → board rafraîchi.

## 11. Dettes attendues

| ID proposé | Sévérité | Objet |
|---|---|---|
| `D-MGF-RUNTIME-MULTI-IA-NON-PROUVEE` | Moyenne | Aucune exécution réelle 3 providers en E2E |
| `D-MGF-RAG-JUGE-NON-CALIBRE` | Basse | Scores du juge non calibrés (pas de golden set) |
| `D-MGF-BUDGET-LLM-MULTIPLIE` | Basse | 4 appels par run : coût ×4 vs flux actuel |
| `D-MGF-PLACEMENT-LOOP-BORNEE` | Basse | Boucle limitée à 10 propositions sans convergence automatique |

## 12. Phasage proposé

| Phase | Contenu | Livrable |
|---|---|---|
| **A** | lib MGF Phase A (`src/lib/pcb/mgf.ts`), route `flux/generate`, tests unitaires | 3 flux + sélection |
| **B** | carte « Validation emplacement », route `flux/place`, route `flux/apply`, boucle bornée | boucle de placement |
| **C** | E2E (si providers/Docker disponibles), calibration RAG, dettes | validation runtime |

## 13. Critères de validation de la spec

1. Les 13 chapitres sont présents.
2. Les briques existantes sont citées avec fichier + ligne.
3. Les contrats de données sont complets.
4. Les modes dégradés et les garde-fous budget sont spécifiés.
5. Les tests prévus sont listés (unitaires + E2E).
6. Aucun code produit, aucune installation, aucune migration Prisma.
