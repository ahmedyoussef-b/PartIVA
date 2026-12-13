# Clôture — kicad-tools M3 (code)

**Date :** 2026-12-12
**HEAD de clôture :** `2a1cc54` (docs(pcb): documenter PARTIVA_KCT_CLI (.env.example + setup))
**Statut :** clos sur le code — validation runtime suspendue

## 1. Périmètre livré

| Lot | Contenu | Commit |
|---|---|---|
| 0 | Spec `SPEC-KICAD-TOOLS-M3.md` v1.2 | `0be9fd1` |
| 1 | `kct-bridge.ts` (doctor + placement), route `place-kct` | `8c7a604` |
| 2 | `kct-bridge.ts` (check), route `check-kct` | `1992910` |
| 2-bis | Note §8.1 (correction test rouge) | `1992910` |

## 2. Ce qui est prouvé

- Tests unitaires : **10/10** (5 lot 1 + 5 lot 2).
- Typecheck : OK.
- ESLint : 0 erreur sur les fichiers du lot.
- R3 (Freerouting référent) : respecté — `fab-engine.ts` L.119-161 intact.
- D1 (`kicad-cli` DRC référent) : respecté — `drc.ts` intact.
- Contrat `kct` : codes retour 0/2/1 confirmés (pas de 5).

## 3. Ce qui n'est pas prouvé (dettes ouvertes)

| Dette | Sévérité | Origine | Condition de levée |
|---|---|---|---|
| `D-KCT-PLACEMENT-NON-E2E-LOCAL` | Basse | Lot 1 | Docker + `kct` |
| `D-KCT-CHECK-NON-E2E-LOCAL` | Basse | Lot 2 | Docker + `kct` |
| `D-KCT-DRC-DOUBLE-ENGINE` | Basse | Lot 2 | `kct` installé |

## 4. Ce qui est suspendu

| Lot | Option | Condition de reprise |
|---|---|---|
| Lot 2-bis | Runtime E2E | Docker Desktop démarré + Postgres test sur 5433 + `kct` installé |
| Lot 3 | `kct drc` ponctuel | Après lot 2-bis |
| Lot 4 | `kct route` contrôle croisé (R3) | Après lot 3 |

## 5. Conditions de reprise

Pour reprendre le module :
1. `docker info` → `Server: OK` (daemon actif).
2. `Test-NetConnection localhost -Port 5433` → `True`.
3. `PARTIVA_KCT_CLI` défini, `kct doctor --format json` → exit 0.
4. Ré-exécuter lot 2-bis (prompt disponible dans `PROMPT_DE_REPRISE.md` v8.34).

Le dépôt reste stable à `2a1cc54` ; aucune dépendance runtime n'est nécessaire pour lire ou compiler le code existant.

---

## Chantier 5 - Optimisation de placement (Module 3) - clos le 2026-12-14

### Bilan des 15 innovations
- **Implémentées** (code + tests unitaires) : #1, #2, #4, #5, #6, #7, #8, #9, #10, #11, #12, #13, #14, #15 → **14**.
- **Reportée** : #3 (RAG topologique) - corpus absent, dépend de C.2.
- **Réserves** : validation runtime E2E/UI suspendue (`D-UI-B4-NON-TESTE`) ; coût LLM du consensus (`D-MGF-CONSENSUS-COUT-LLM`).

### Lots
- **Lot A** (serveur) : A.1 → A.7-bis, 8 commits (`205c23e` → `e7f7c3c`), test runtime 6/6 movables.
- **Lot B** (UI) : B.1 → B.5, commits `92be7cb`, `bcea033`, `d95fa96`, `80db23b` (B.4 sans commit).
- **Lot C** (qualité) : C.2 → C.7, commits `044c228`, `99e4ac2`, `0160685`, `09134c1`, `26b28ea`, `6e05af4` ; C.1 reportée.

### Dettes restantes (Module 3 placement)
`D-MGF-UI-NON-PILOTEE`, `D-MGF-ENV-MORTS-POOL`, `D-MGF-RAG-ENRICHISSEMENT-VECTORIEL`, `D-MGF-OPENROUTER-RATE-LIMIT`, `D-MGF-GITHUB-MODELS-FORMAT-NON-STANDARD`, `D-MGF-CONSENSUS-COUT-LLM`, `D-MGF-RAG-TOPOLOGIQUE-REPORTE`, `D-UI-B4-NON-TESTE`.

### Conditions de reprise
- Auth admin sur l'instance Tauri (ou flux adopté sur l'instance web) pour l'E2E UI.
- Clé/crédits pour un 4e provider si souhaité.
- Corpus de placements validés pour C.1.
