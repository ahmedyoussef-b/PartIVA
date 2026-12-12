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
