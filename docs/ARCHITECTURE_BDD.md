# Architecture BDD Hybride — PartIVA

## 🎯 Principe

**Un schéma = un provider = un client généré.** On ne tente jamais de faire
servir deux providers par un seul client Prisma (cause des erreurs
`Driver Adapter ... is not compatible with the provider ...`).

Trois bases, trois responsabilités, une seule API :

| Base | Provider | Client généré | Usage |
|------|----------|---------------|-------|
| **Locale** | SQLite | `src/generated/prisma` | Tauri hors ligne, données locales, 28 règles |
| **Web** | PostgreSQL (Neon) | `src/generated/prisma-web` | Vercel, sync cloud, utilisateurs |
| **Vectorielle** | JSON local **ou** pgvector | `src/lib/vector` | RAG / embeddings |

## 📁 Structure

```
prisma/
  schema.prisma        ← source de vérité UNIQUE des modèles (sqlite)
  schema.web.prisma    ← dérivé automatiquement (postgresql)
  seed.rules.ts        ← 28 règles d'art C1–C4
  seed-run.ts          ← injecte les règles dans la BDD du mode courant

scripts/
  generate-clients.mjs ← génère les DEUX clients à partir du schéma source

src/lib/
  db/mode.ts           ← source de vérité du mode (web | local)
  prisma-local.ts      ← client SQLite (adapter better-sqlite3)
  prisma-web.ts        ← client PostgreSQL (adapter pg)
  prisma.ts            ← sélecteur unique exporté vers toute l'app
  auth.ts              ← Better Auth avec le provider du mode courant
  vector/
    types.ts           ← contrat VectorStore
    local.ts           ← store JSON (hors ligne)
    web.ts             ← pgvector dans Neon
    index.ts           ← sélecteur aligné sur dbMode
```

## 🔀 Détermination du mode (`src/lib/db/mode.ts`)

1. `PARTIVA_DB_MODE=web|local` → forcage explicite (CI/tests)
2. `DATABASE_URL` en `postgres://` / `postgresql://` → **web**
3. Sinon (`file:`, `sqlite:`, vide) → **local**

Le client correspondant est le **seul instancié** — aucun adaptateur inutile,
aucun conflit possible.

## 🚀 Commandes

```bash
# Générer les deux clients (postinstall / build automatique)
npm run db:generate

# BDD locale
npm run db:push:local
npx tsx prisma/seed-run.ts          # 28 règles d'art
npx tsx prisma/seed-admin.ts        # admin depuis .env.local (lecture seule)

# BDD web
npm run db:push:web
PARTIVA_DB_MODE=web npx tsx prisma/seed-run.ts
```

## ✅ Garanties

- **Zéro conflit de provider** : chaque client est généré pour son provider.
- **Zéro contournement** : pas de cast d'adaptateur conditionnel, pas de
  modification de schéma à la main, pas de fichier de cache à supprimer.
- **Une seule définition des modèles** : `schema.web.prisma` est dérivé.
- **Une seule API** : `import { prisma } from '@/lib/prisma'` partout.
- **Une seule API vectorielle** : `import { vectorStore } from '@/lib/vector'`.
- **Typecheck complet** : 0 erreur TypeScript.
