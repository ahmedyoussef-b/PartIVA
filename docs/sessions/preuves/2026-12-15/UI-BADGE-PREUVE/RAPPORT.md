# UI-BADGE-PREUVE — Rapport (docs + preuve)

Date: 2026-12-16
Projet: `cmxcgfelq00002ofc4sty18if`
Dette: `D-UI-BADGE-DEGRADE-ABSENT` (Basse)

## UB-1 — Code badge (preuve brute)

Source: `src/app/admin/pcb/[projectId]/workflow/workflow-steps.tsx`

- L67: `const [lastPlacementFallback, setLastPlacementFallback] = useState(false);`
- L218: `setLastPlacementFallback(placedArr.some((p) => p?.source === 'fallback'));`
- L531-538:
  - condition: `{lastPlacementFallback && (...)}`
  - `data-testid="workflow-placement-degraded-badge"`
  - texte: `Mode dégradé: placement déterministe (fallback LLM).`

=> Badge présent dans le code, conditionné à `source === 'fallback'` (chaîne code confirmée).

## UB-2 — Test

Recherche: `rg "workflow-placement-degraded-badge|lastPlacementFallback" src` => seules occurrences dans `workflow-steps.tsx` (L67,L218,L531,L534). **Aucun test UI** trouvé.

## UB-3 — Preuve HTTP/SSR

- Badge rendu côté client (composant workflow, état React). Pas de SSR affichant le badge par défaut (`lastPlacementFallback` initial false).
- Endpoint admin protégé (HTTP probe antérieur: 401 sans session). Pas de capture navigateur/canvas pilotable en CLI.
- Chaîne API prouvée séparément: `MGF-FALLBACK-SOURCE-FIX/runtime-direct.json` montre `placed[0].source="fallback", fallbackReason="llm_unavailable"` (réponse place-component réelle en handler direct).

=> Pas de capture UI runtime du badge affiché. Preuve = code + chaîne API (source fallback prouvée), insuffisante pour "preuve UI/runtime montrant le badge".

## UB-4 — Dette

`D-UI-BADGE-DEGRADE-ABSENT` reste **Partiellement résolu** (preuve chaîne code+API ajoutée; capture UI manuelle restante).

## UB-5 — Non-régression / typecheck

- `vitest run src/lib/pcb src/app/api/pcb src/lib/rag` => **83 files / 782 tests PASS**
- `npm run typecheck` => **EXIT 0**

## Verdict

**PASS partiel / NON CLOSE** — preuve code+chaîne API suffisante pour confirmer le câblage, mais pas de preuve UI/runtime affichant le badge (critère de clôture dette non atteint). Dette maintenue partiellement résolue.