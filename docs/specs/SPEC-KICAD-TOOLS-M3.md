# SPEC-KICAD-TOOLS-M3

**Type :** Spec d'intégration (document de conception — aucun code)
**Version :** 1.2 (proposée)
**Date :** 2026-12-12
**Révision :** v1.2 (2026-12-12) — réconciliation §3.1 avec l'implémentation lot 1 (`PARTIVA_KCT_CLI` obligatoire, pas de fallback PATH).
**Auteur :** IA interne
**Statut :** À valider par le coordinateur
**Outil évalué :** `kicad-tools` (dépôt officiel `2AMLogic/kicad-tools`, MIT, PyPI 0.30.0)
**Sources outils :** https://github.com/2AMLogic/kicad-tools ; https://pypi.org/project/kicad-tools/ (consultées 2026-12-12)

---

## Chapitre 1 — Objet et périmètre

### 1.1 Objet

Définir l'intégration de `kicad-tools` comme moteur d'exécution du Module 3 (Conception) pour PartIVA : placement optimisé, routage en contrôle croisé, DRC en pré-contrôle.

### 1.2 Périmètre

- **Placement** : `kct placement optimize` sur un `.kicad_pcb` issu de DESIGN1 (production).
- **Routage** : `kct route` en contrôle croisé uniquement (voir §2.1).
- **DRC** : `kct check` (pur Python) en pré-contrôle consultatif (voir §2.2).

### 1.3 Exclusions explicites

- `SPEC1 → DESIGN1` : déjà couvert par `src/lib/pcb/design/design-engine.ts` (`generateDesign`, L.234+). Hors périmètre.
- Export Gerber/drill/CPL : Module 4 (`src/lib/pcb/fab/fab-engine.ts`). Hors périmètre.
- BOM/sourcing composants : M2.5 (`source-components/route.ts`). Hors périmètre.
- Installation de `kicad-tools` : interdite à ce stade ; la spec décrit seulement l'épinglage et le préflight.
- Aucun test réel exécuté dans cette spec : elle décrit ce qui sera testé (Chapitre 7).

### 1.4 Public cible

L'implémenteur qui exécutera la spec via un prompt d'implémentation distinct. Chaque affirmation technique renvoie à un fichier + ligne du dépôt ou à la documentation `kicad-tools`.

---

## Chapitre 2 — Décisions de référentiel (réserves Q1)

### 2.1 Routeur de référence → **R3** (`kct route` = contrôle croisé, DSN/SES reste référent)

**Décision : R3.**

Justification :

1. La chaîne actuelle est éprouvée : `fab-engine.ts` L.119-161 exporte le DSN via `pcbnew` (`exportDsnWithPcbnew`, `pcbnew-router.ts` L.30), lance Freerouting, réimporte le SES (`importSesWithPcbnew`, L.47) puis vérifie le DRC. La dette `D-PCB-AUTOROUTER-ABSENT` est documentée « Basse » et le routage natif est clos (DRC 1 warning silkscreen / 0 unconnected, `DETTES.md`).
2. **R1** (remplacement) supprimerait du code qui produit des exports réels : régression interdite sans preuve supérieure.
3. **R2** (deux moteurs configurables) multiplierait les chemins d'exécution et les modes de panne pour un gain non démontré.
4. **R3** conserve le référentiel et permet une comparaison contrôlée, hors pipeline de production.

Conséquences :

- `kct route` **n'est pas câblé** dans le pipeline de production à l'implémentation initiale. Un lot ultérieur pourra exécuter une comparaison manuelle sur une copie du board et consigner les écarts.
- Le routage de référence reste DSN/SES + Freerouting (`fab-engine.ts` L.119-161).
- Aucune suppression de code de routage existant.

### 2.2 DRC de référence → **D1** (`kicad-cli pcb drc --format json` reste référent)

**Décision : D1.**

Justification :

1. Le DRC référent actuel est `kicad-cli pcb drc --format json` (`drc.ts` L.165-169, chemin L.156-158) et son JSON est déjà parsé normalisé (`erc-drc-parser.ts` L.1, utilisé par `runDrc` L.180-196).
2. **D2** (`kct drc`) appelle lui-même `kicad-cli` : même binaire, même rapport, un wrapper de plus, gain nul.
3. **D3** (`kct check`, pur Python) est un moteur de règles **différent** : l'adopter comme référent changerait silencieusement le verdict VERT/ROUGE du projet sans étude de concordance. Non conforme à la charte §10 (pas de changement de verdict sans preuve).
4. `kct check` reste utile comme **pré-contrôle rapide** pendant le placement (pas de dépendance `kicad-cli`), en mode consultatif.

Conséquences :

- Le verdict DRC officiel reste `kicad-cli` (D1).
- `kct check --mfr jlcpcb --format json` est exécuté après placement, **loggué** `[KCT][CHECK]` et **non bloquant** : il ne modifie ni `Design1.drcErc` ni le statut du wizard.
- Une étude de concordance `kct check` vs `kicad-cli` pourra requalifier D3 plus tard (dette proposée au Chapitre 9).

---

## Chapitre 3 — Préflight et localisation

### 3.1 Variable d'environnement

- **`PARTIVA_KCT_CLI`** : chemin absolu vers l'exécutable `kct` (ou `kct.exe` sous Windows), calqué sur `PARTIVA_KICAD_CLI` (`drc.ts` L.156-158).
- Résolution : `process.env.PARTIVA_KCT_CLI?.trim()` — **`PARTIVA_KCT_CLI` obligatoire, pas de fallback PATH** (décision lot 1 du 2026-12-12 : l'ordre IA externe prime sur la spec v1.1). Si absent : erreur `PARTIVA_KCT_CLI non defini - kct introuvable.` Pas de chemin codé en dur.
- Si introuvable : erreur explicite `PARTIVA_KCT_CLI non defini - kct introuvable.` ; **aucun fallback silencieux**, aucun repli automatique.

### 3.2 Préflight

1. Résoudre le binaire (§3.1).
2. `kct --version` → version installée (timeout 15 s).
3. `kct doctor --format json` → diagnostic d'installation. Sortie JSON **confirmée** (`src/kicad_tools/cli/commands/doctor.py` L.43-52 : `output_format = getattr(args, "doctor_format", "text")` puis `json.dumps(payload, indent=2)` ; sortie additive). Exit 0 par défaut (informatif), exit 1 avec `--strict` si drift de version ou préflight `fail`. Un échec `--strict` **bloque** l'appel.
4. Vérifier que la version installée correspond au pin (sinon warning `[KCT][VERSION]` non bloquant, ou blocage si `strict`).

### 3.3 Version épinglée

- **`kicad-tools==0.30.0`** (version PyPI au 2026-12-12, source : https://pypi.org/project/kicad-tools/).
- Le pin doit vivre dans un fichier de verrouillage dédié (ex. `tools/kct/requirements.txt` ou équivalent décidé à l'implémentation) ; toute montée de version passe par une revue explicite.
- Justification du pin : API 0.x à évolution rapide (14 994 commits, release v0.30.0 du 2026-12-03, source GitHub).

---

## Chapitre 4 — Contrat d'appel CLI

Toutes les invocations passent par `execFile` (pas de shell), avec `maxBuffer` ≥ 10 Mo et timeout explicite. Sortie JSON systématique (`--format json`), conformément à la documentation `kicad-tools` consultée 2026-12-12.

### 4.1 `kct doctor` (préflight)

| Champ | Valeur |
|---|---|
| Commande | `kct doctor` |
| Arguments | aucun |
| Entrée | aucune |
| Sortie | JSON (`--format json`, confirmé par `doctor.py` L.43-52 ; sortie additive) |
| Code retour | 0 = OK (comportement par défaut, informatif) ; 1 avec `--strict` si drift ou préflight `fail` → erreur bloquante en mode strict |
| Timeout | 30 s |
| Gestion erreur | erreur structurée `KCT_PREFLIGHT_FAILED`, stderr borné à 4 Ko |

### 4.2 `kct placement optimize` (production)

| Champ | Valeur |
|---|---|
| Commande | `kct placement optimize <board.kicad_pcb> --iterations <N> -o <placed.kicad_pcb>` |
| Arguments | `<board>` : chemin absolu du `.kicad_pcb` ; `--iterations` : entier, défaut **1000** (recommandé) ; `-o/--output` : fichier de sortie ; `--format json` |
| Entrée | `.kicad_pcb` généré par `generateKicadPcb` (Chapitre 5) ou copie de `carte-test.kicad_pcb` |
| Sortie | JSON stdout + board placé écrit dans `-o`. `-o/--output` est **supporté** (exemple officiel `docs/reference/cli.md` L.3940 : `kct placement optimize board.kicad_pcb -o optimized.kicad_pcb`) : **toujours passer `-o`**, ne jamais compter sur une écriture in-place. |
| Code retour | 0 = OK ; non nul = échec (voir §4.6) |
| Timeout | 120 s (placement) |
| Gestion erreur | JSON invalide → `KCT_INVALID_JSON` ; timeout → `KCT_TIMEOUT` ; stderr capturé |

### 4.3 `kct check` (pré-contrôle DRC consultatif)

| Champ | Valeur |
|---|---|
| Commande | `kct check <board.kicad_pcb> --mfr jlcpcb --format json` |
| Arguments | `<board>` ; `--mfr jlcpcb` (profil fabricant) ; `--format json` |
| Entrée | board placé |
| Sortie | JSON avec `verdict` (`pass`/`fail`/`incomplete`) et `exit_code` en tête (`docs/reference/cli.md` L.1339-1341) |
| Code retour | `0` pass (ou `incomplete` avec `--allow-incomplete`) ; `2` échec DRC ou vérification incomplète ; `1` outil non exécutable (fichier absent, parse error, usage) — `docs/reference/cli.md` L.1356-1359. **Pas de code 5.** Toujours parser le JSON d'abord. |
| Timeout | 120 s |
| Gestion erreur | consultatif : un échec est loggué `[KCT][CHECK][WARN]`, jamais bloquant |

### 4.4 `kct drc` (contrôle ponctuel optionnel)

| Champ | Valeur |
|---|---|
| Commande | `kct drc <board.kicad_pcb>` |
| Usage | comparaison ponctuelle avec D1 (Chapitre 2.2), hors production |
| Code retour | 0 aucune erreur ; 1 erreurs (ou échec) ; 2 warnings avec `--strict` (`docs/reference/cli.md` L.1026). **Pas de code 5.** |
| Timeout | 300 s |

### 4.5 `kct route` (contrôle croisé, lot ultérieur)

| Champ | Valeur |
|---|---|
| Commande | `kct route <board.kicad_pcb> [--nets ...] [--skip-nets ...]` |
| Usage | comparaison manuelle R3 uniquement, jamais dans le pipeline |
| Code retour | à mesurer ; traiter tout non-zéro comme résultat à analyser |
| Timeout | 600 s |

### 4.6 Politique de codes retour (wrapper PartIVA)

- **0** : succès (`kct check` : pass ; `kct drc` : aucune erreur).
- **2** : `kct check` : échec DRC ou vérification incomplète ; `kct drc` : warnings avec `--strict` (`cli.md` L.1026, L.1356-1359). Ce n'est **pas** un crash : parser le JSON (`verdict`, `exit_code`) et remonter le résultat.
- **1** : l'outil n'a pas pu s'exécuter (fichier absent, parse error, usage) → erreur structurée.
- **5** : **réservé à `kicad-cli`** (`kicad-cli-adapter.ts` L.52-55) ; ne jamais l'attribuer à `kct`.
- **124** : timeout **imposé par notre wrapper** (convention GNU), pas par `kct`.
- **Autre** : erreur structurée avec code, stderr borné et commande (jamais de secrets).

---

## Chapitre 5 — Conversion `DESIGN1` → `.kicad_pcb`

### 5.1 Réutilisation

**Oui** : `generateKicadPcb(design)` (`src/lib/pcb/design/kicad-pcb.ts` L.137-209) convertit déjà `Design1` (`design/types.ts` L.51-82 : `netlist`, `placement`, `drcErc`) en `.kicad_pcb` :

- chemin de sortie : `data/pcb-boards/<projectId>/<projectId>.kicad_pcb` (L.138-140) ;
- board : `(version 20240108)` (format KiCad 8), `(generator "PartIVA")` (L.187) ;
- nets déclarés depuis `design.netlist.nets` (L.149-151, L.185) ;
- footprints depuis `design.placement.components` avec position/rotation/côté (L.158-183) ;
- net sur chaque pad (L.167-172) ;
- contour `Edge.Cuts` : rectangle `x0,y0 → x1,y1` (L.145-147, L.205).

### 5.2 Ce qui manque

- Aucune piste de routage (normal : board non routé, kicad-tools place/route dessus).
- Pas de fichier « placé » distinct : l'implémentation doit écrire `<projectId>.placed.kicad_pcb` pour ne pas écraser l'original (si `kct optimize` est in-place, `NON VÉRIFIÉ`).
- Pas de mapping inverse board placé → `Design1.placement.components` : à spécifier à l'implémentation (lecture des positions depuis le `.kicad_pcb` via `kicad-tools` ou parser existant `kicad-file-reader.ts`).

### 5.3 Compatibilité de format

Le board généré est en KiCad 8 (`20240108`), supporté par `kicad-tools` (« Handles all KiCad 8.0+ file formats », README). Le plateau principal du projet `carte-test.kicad_pcb` est en **KiCad 10** (`(version 20260206)`, `generator_version 10.0`, 158 532 o) : supporté par kicad-tools (formats 8.0+ ; CI amont épinglée KiCad 10.0.6), à confirmer en E2E.

---

## Chapitre 6 — Sortie et parsing

### 6.1 Format imposé

`--format json` **systématique**. Si une commande ne l'accepte pas, l'implémentation doit le documenter et parser le texte (jamais de regex sur un format non prouvé sans test).

### 6.2 Structures typées à déclarer (implémentation)

```ts
interface KctPlacementResult {
  components: Array<{ ref: string; xMm: number; yMm: number; rotationDeg: number }>;
  raw: unknown; // JSON amont conservé pour audit
}
interface KctCheckResult {
  violations: Array<{ ruleId?: string; message: string; severity?: string }>;
  summary: { total: number };
  raw: unknown;
}
interface KctRouteResult {
  unrouted: number;
  tracks: number;
  vias: number;
  raw: unknown;
}
```

Les noms de champs **exacts** du JSON amont sont `NON VÉRIFIÉS` : l'implémentation doit les relever au premier run et adapter les mappers, sans changer ce contrat de haut niveau.

### 6.3 Codes retour

Voir §4.6 : les codes `kct` sont `0` (succès), `2` (échec/incomplet pour `check`, warnings `--strict` pour `drc`) et `1` (outil non exécutable) — **pas `5`**. Toute réponse est classée d'abord par le JSON (`verdict`, `exit_code` quand présents, `cli.md` L.1339-1341), puis par le code retour : `RESULTAT` / `ERREUR` / `TIMEOUT`.

### 6.4 Persistance

- Placement : mise à jour de `Design1.placement.components` (xMm, yMm, rotationDeg) ; le board placé reste un artefact fichier sous `data/pcb-boards/`.
- Pré-contrôle DRC : **aucune** écriture dans `Design1.drcErc` (consultatif, §2.2) ; log `[KCT][CHECK]` uniquement.
- Aucun nouveau champ Prisma en v1 de l'intégration (à rouvrir si besoin).

### 6.5 Logs

Convention existante (`[RAG]`, `[PCB]`) : `[KCT][PREFLIGHT]`, `[KCT][PLACE]`, `[KCT][CHECK]`, `[KCT][ROUTE]` avec `{ command, exitCode, durationMs, parsed }` — jamais de secrets ni de chemins utilisateur complets dans les logs de niveau info.

---

## Chapitre 7 — Tests prévus

Aucun test n'est exécuté par cette spec ; voici la liste à écrire.

### 7.1 Tests unitaires

1. `resolveKctPath()` : `PARTIVA_KCT_CLI` défini → utilisé ; absent → throw explicite (pas de fallback PATH).
2. `parseKctJson()` : 3 cas — JSON valide OK ; JSON valide avec violations ; JSON invalide → `KCT_INVALID_JSON`.
3. Politique codes retour : 0 → OK ; 2 → `RESULTAT` (échec DRC / incomplet) si JSON présent ; 1 → `ERREUR` ; timeout → `KCT_TIMEOUT`.
4. Conversion `DESIGN1` fixture → board : version `20240108`, présence `Edge.Cuts`, nets et pads assignés (`kicad-pcb.ts` L.185-205).
5. Mapping board placé → `Design1.placement.components` : positions préservées à la tolérance du format.

### 7.2 Tests E2E

Sur une **copie** de `carte-test.kicad_pcb` (158 532 o, KiCad 10) :

1. `kct placement optimize` → exit 0, JSON parsé, board de sortie lisible par `kicad-cli`.
2. DRC référent (`kicad-cli pcb drc`, D1) sur le board placé → **0 violation** (ou aucune régression vs baseline).
3. Contrôle géométrique : tous les composants dans le contour `Edge.Cuts`.
4. Netlist préservée : nombre de nets et affectation pad↔net inchangés (comparaison avant/après).
5. Timeout non atteint (120 s).

### 7.3 Critères de succès

- DRC 0 violation après placement (ou pas de régression documentée).
- Netlist préservée.
- Tous les composants dans le cadre.
- JSON parsé, jamais de crash ; timeout non atteint.

### 7.4 Critères d'échec

- Crash ou JSON invalide.
- Timeout.
- Composants hors cadre.
- Régression DRC.
- Netlist modifiée.

---

## Chapitre 8 — Repli `circuit-weaver`

- **Condition de repli** : `kicad-tools` échoue à l'intégration (E2E non concluant, régressions DRC, API 0.x incompatible, pin de version impossible).
- **Périmètre `circuit-weaver`** : `optimize-placement` (placement SA review-only), `autoroute` (via Freerouting), DRC KiCad natif avant publication.
- **Différences** : Java + Freerouting requis (déjà présents : `prerequisites.ts` L.57, `pcbnew-router.ts`), statut alpha, 1 ★, 40 issues ouvertes, Python KiCad requis pour `place-pcb`.
- **Décision** : repli **documenté, pas automatique** — le coordinateur tranche explicitement. Aucun basculement automatique dans le code.
- Sources : https://github.com/mattpainter701/circuit-weaver ; https://pypi.org/project/circuit-weaver/ (2026-12-12).

---

## Chapitre 9 — Dettes attendues

Dettes **proposées** (non créées par cette spec) :

| ID proposé | Sévérité | Objet | Déclencheur |
|---|---|---|---|
| `D-KCT-ROUTER-MIXTE` | Basse | Deux moteurs de routage coexistent (Freerouting référent + `kct route` en contrôle) | Si R3 implémenté |
| `D-KCT-DRC-DOUBLE-ENGINE` | Basse | `kct check` consultatif à côté du DRC `kicad-cli` référent — concordance non étudiée | Si D1 + `kct check` |
| `D-KCT-VERSION-PIN-A-VERIFIER` | Moyenne | Version `kicad-tools` épinglée non testée en runtime sur ce poste | À l'implémentation |
| `D-KCT-FALLBACK-CIRCUIT-WEAVER` | Moyenne | Repli non automatique : décision manuelle si `kicad-tools` échoue | Si E2E non concluant |

---

## Chapitre 10 — Critères de validation de la spec

1. **10 chapitres présents** : oui.
2. **Décisions R et D tranchées avec justification** : oui — R3 (§2.1), D1 (§2.2), preuves citées (`fab-engine.ts` L.119-161, `drc.ts` L.156-169, `kicad-cli-adapter.ts` L.52-55).
3. **Contrat d'appel `kct` exhaustif** : oui (§4.1-4.6) ; champs non vérifiables marqués `NON VÉRIFIÉ`.
4. **Tests prévus listés (unitaires + E2E)** : oui (§7.1-7.4).
5. **Repli `circuit-weaver` documenté** : oui (Chapitre 8).
6. **Dettes attendues listées** : oui (Chapitre 9).
7. **Aucun code produit, aucune installation effectuée** : oui (document uniquement).

---

## Note de correction — lot 2 (2026-12-12)

Le test 10 (`kctCheck` — JSON invalide) échouait au premier run : le parsing JSON
était dans le bloc `try`, si bien qu'une erreur de parsing était capturée comme
erreur d'exécution (`status: 'error'`) au lieu de `throw`.

Correction : le parsing a été déplacé après le `catch` :
- exit 1 → `status: 'error'`
- exit 0/2 + JSON invalide → `throw`

Preuve : 10/10 tests passed après correction.
