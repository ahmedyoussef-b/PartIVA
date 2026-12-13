# MGF (Moteur Générateur de Flux) — configuration

## Variables

| Variable | Rôle | Défaut |
|---|---|---|
| `PARTIVA_MGF_PROVIDERS` | Liste ordonnée des fournisseurs du fan-out (3 max) | 3 premiers disponibles |
| `PARTIVA_MGF_JUDGE_PROVIDER` | Fournisseur de l'IA juge (RAG) | premier hors fan-out |
| `CLOUDFLARE_ACCOUNT_ID` | Compte Cloudflare Workers AI | — |
| `CLOUDFLARE_API_TOKEN` | Token Workers AI | — |
| `CLOUDFLARE_MODEL` | Modèle Cloudflare | `@cf/meta/llama-3.3-70b-instruct-fp8-fast` |

## Piège `.env` vs `.env.local`

- **Next.js** : `.env.local` est prioritaire sur `.env`.
- **Scripts `tsx`** : `dotenv` charge `.env` **avant** `.env.local` (via `dotenv/config` importé par `src/lib/prisma.ts`) et **n'écrase pas** une valeur déjà définie. `.env.local` ne remplace donc pas `.env`.

Pour un test en script, forcer la variable dans l'environnement :

    $env:CLOUDFLARE_MODEL='@cf/meta/llama-3.3-70b-instruct-fp8-fast'
    $env:PARTIVA_DB_MODE='local'
    npx tsx scripts/mon-test.ts

## Fournisseurs sains (2026-12-13)

`groq`, `gemini`, `cloudflare` (llama-3.3-70b-instruct-fp8-fast). OpenRouter retiré du pool (429/quota inconnu, crédits insuffisants) — dette `D-MGF-OPENROUTER-RATE-LIMIT`.

## Vérification

Run MGF réel attendu : 3 candidats valides, `degraded: false`, juge OK.
