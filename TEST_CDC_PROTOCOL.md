# 🧪 Protocole de Test — Flux CDC → GERBER (endpoints réels)

## ⚠️ Important

Les anciens endpoints `/api/cdc/validation-state/test` et
`/api/cdc/validation-state/full-scenario` **n'existent pas**. Ce document
utilise les vrais endpoints de l'application.

## ✅ Prérequis

1. Application démarrée : `cd F:\PartIVA\desktop && npm run tauri dev` (port 3100)
2. Compte ADMIN : `npx tsx prisma/set-admin.ts admin@test.com`
3. 28 règles chargées : `npx tsx prisma/seed-run.ts`

## 🚀 Test complet automatisé

```bash
node scripts/test-flow.mjs
```

Ce script :
1. Se connecte avec le compte ADMIN (session cookie Better Auth)
2. Crée un projet via `/api/pcb/requirements/parse`
3. Vérifie l'état CDC via `GET /api/cdc/validation-state`
4. Ajoute les 5 catégories CDC requises via `/api/pcb/requirements/add`
5. Valide SPEC1 via `/api/pcb/requirements/validate`
6. Affiche tous les résultats

## 📋 Étapes détaillées (vrais endpoints)

| # | Endpoint | Verbe | Résultat attendu |
|---|----------|-------|------------------|
| 1 | `/api/auth/sign-in/email` | POST | 200 + cookie session |
| 2 | `/api/pcb/requirements/parse` | POST | 200 + `projectId` |
| 3 | `/api/cdc/validation-state?projectId=...` | GET | 200 + 5 critères |
| 4 | `/api/pcb/requirements/add` | POST ×5 | 200 (usage, function, processing, mechanical, manufacturing) |
| 5 | `/api/pcb/requirements/validate` | POST | 200 + `status: requirements_validated` + calculs SPEC1 |

## 📊 Résultat obtenu (validé le 2026-12-04)

```
POST /api/auth/sign-in/email            → 200 (role: ADMIN, cookie capturé)
POST /api/pcb/requirements/parse        → 200 (projectId)
GET  /api/cdc/validation-state          → 200 (5 critères "rouge" par défaut)
POST /api/pcb/requirements/add ×5       → 200 (catégories confirmées)
POST /api/pcb/requirements/validate     → 200
  status: requirements_validated
  spec1Calculations: { r1: 10000, r2: 10000, capacitance: 10, ledResistance: 150, frequency: 4.8 }
  spec1Complete: true
```

## 🔧 Comportements métier attendus

- **422 `CDC_INCOMPLETE`** : si une catégorie requise manque ou n'est pas confirmée
- **401/403** : si l'utilisateur n'est pas ADMIN
- **422 `NEGOTIATION_REQUIRED`** : conflit Module 1 ↔ Module 2 détecté

## 🏗️ Architecture validée

Ce test valide simultanément :
- ✅ BDD locale SQLite (projets, exigences, règles, utilisateurs)
- ✅ Authentification Better Auth avec le bon provider
- ✅ Les 28 règles d'art C1-C4
- ✅ Le moteur de calcul NE555 (led-flasher)
- ✅ Le gate CDC (complétude des 5 catégories)
- ✅ L'architecture hybride sans conflit de provider
