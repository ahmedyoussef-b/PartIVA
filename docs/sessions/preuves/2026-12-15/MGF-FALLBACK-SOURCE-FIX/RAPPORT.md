# MGF-FALLBACK-SOURCE-FIX — Rapport (code+tests)

Date: 2026-12-16
Branche: `master`

## Objet

Clarifier le message trompeur "LLM indisponible/fallback" quand un appel LLM a eu lieu mais a été rejeté/inutilisable.

## Cause (preuve existante)

- `docs/sessions/preuves/2026-12-15/MGF-VALIDATION-HTTP/response-b4.json` + log serveur `[LLM:usage] gemini-3.5-flash-lite total=1285` mais réponse `source:"fallback"` / rationale "LLM indisponible".

## Correctif (additif)

Fichier: `src/app/api/pcb/flux/place-component/route.ts`
- Ajout `fallbackReason?: 'llm_rejected' | 'llm_unavailable'` sur les items `placed` (contrat additif, `source:"fallback"` conservé).
- Ajout `llmCalled` flag (true après retour `callLlmWithRotation`).
- `catch`: marque `llm_unavailable` uniquement si LLM non appelé.
- Fallback: si `llmCalled && !point` => `llm_rejected`; message clarifié:
  - rejet verdict: "LLM appelé, verdict rejeté ..."
  - réponse inutilisable: "LLM appelé mais réponse inutilisable/rejetée ..."
  - indisponible: "LLM indisponible ..."

## Tests

- `src/app/api/pcb/flux/place-component/route.test.ts` (nouveau)
  - cas 1: LLM indisponible (callLlmWithRotation rejette) => `source=fallback`, `fallbackReason=llm_unavailable`, rationale contient "LLM indisponible" — PASS
  - cas 2: LLM appelé mais réponse inutilisable (ref mismatch) => `source=fallback`, `fallbackReason=llm_rejected`, rationale contient "LLM appelé" — PASS
- Commande: `.\node_modules\.bin\vitest.cmd run src/app/api/pcb/flux/place-component/route.test.ts`
- Résultat: **1 file / 2 tests PASS**

## Preuve runtime

- HTTP probe dev server `POST http://localhost:3100/api/pcb/flux/place-component` `{projectId:"cmxcgfelq00002ofc4sty18if",ref:"U1"}` => **401 Unauthorized** (endpoint reachable, auth admin requis; pas de session CLI).
- Runtime handler direct (preuve brute): `docs/sessions/preuves/2026-12-15/MGF-FALLBACK-SOURCE-FIX/runtime-direct.json`
  - `http_status: 200`
  - `placed[0].source: "fallback"`
  - `placed[0].fallbackReason: "llm_unavailable"`
  - rationale: "Placement déterministe de repli (LLM indisponible) : U1 positionné à (12, 8) mm ..."

## Non-régression / typecheck

- `.\node_modules\.bin\vitest.cmd run src/lib/pcb src/app/api/pcb src/lib/rag` => **82 files / 781 tests PASS**
- `npm run typecheck` => **EXIT 0**

## Dette

- `D-MGF-FALLBACK-SOURCE-INCOHERENT` (Basse) -> **Close** (2026-12-16).

## Verdict

**PASS (code+tests+runtime handler proof).** Message clarifié + `fallbackReason` additif; non-régression OK.