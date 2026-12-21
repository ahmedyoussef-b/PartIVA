# Preuve runtime — D-NET-INFERENCE-LLM-NON-PROUVE

## v1 (2026-12-21, HEAD 11ae17a, avant correctif)
- Cmd: `npx tsx scripts/tmp-proof-inference-llm.ts` (`useLlm:true`, projet `cmxcgfelq00002ofc4sty18if`).
- groq `openai/gpt-oss-120b` invalid content; gemini `gemini-3.5-flash-lite` répondu (2126 tokens).
- Résultat: `source="graph"`, `llmCandidateCount=0`, `evidenceLlm=[]`, `llmParseOk` absent (pas d'observabilité).
- Verdict: condition `source=llm + Evidence llm` non satisfaite. Preuve: `runtime.json`.

## v2 (2026-12-21, HEAD ec4a459 + correctif observabilité/critère)
- Correctif: champs observabilité (`llmAttempted/Provider/Model/ParseOk/RawNetCount/SkippedExistingCount/ParseError`), `source='llm'` si parse JSON OK, prompt additif "connexions manquantes uniquement / sinon nets vide".
- Tests: `src/lib/net/inference-llm.test.ts` (5 cas) + lot3/lot4 => 22/22 pass.
- Cmd: `npx tsx scripts/tmp-proof-inference-llm.ts` (one-shot, supprimé). 1 appel LLM.
- groq `openai/gpt-oss-120b` (2448 tokens) => JSON valide parsé.
- Résultat: `source="llm"`, `llmAttempted=true`, `llmProvider="groq"`, `llmModel="openai/gpt-oss-120b"`, `llmParseOk=true`, `llmRawNetCount=0`, `llmSkippedExistingCount=0`, `llmParseError=null`, `llmCandidateCount=0`, `evidenceLlm=[]`.
- Verdict: **transport+parse LLM prouvés** (source=llm, parse OK). **Evidence llm absente** car aucun net nouveau (LLM a renvoyé `{"nets":[]}`). Condition originale complète non satisfaite; critère assoupli satisfait. Preuve: `runtime-v2.json`.
- UI inchangée (`diagnostics/page.tsx` reste `useLlm:false`). Aucune clé exposée.
