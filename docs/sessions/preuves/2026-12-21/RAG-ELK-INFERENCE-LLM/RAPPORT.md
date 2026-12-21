# Preuve runtime — D-NET-INFERENCE-LLM-NON-PROUVE

- **Date** : 2026-12-21
- **HEAD** : `11ae17a24ac774828e43b7743db99694f32ffb6b` (master)
- **Projet test** : `cmxcgfelq00002ofc4sty18if`
- **Commande** : `npx tsx scripts/tmp-proof-inference-llm.ts` (script one-shot supprimé après exécution)
- **Prérequis budget** : groq/gemini/cloudflare tous disponibles (used=0, not exhausted) — preuve `getProvidersHealth` brute dans `runtime.json`.
- **Exécution** : `inferConnections({ projectId, graph, normalized, design, useLlm: true })` appelé une seule fois.
- **Observation runtime** :
  - groq (`openai/gpt-oss-120b`) appelé, 2662 tokens total, résultat "invalid content, trying next provider".
  - gemini (`gemini-3.5-flash-lite`) appelé ensuite, 2126 tokens total, appel retourné.
  - Résultat final `inferConnections` : `source="graph"`, `candidateCount=7`, `llmCandidateCount=0`, `evidenceLlm=[]`, `guard.acquired=true`, `needsReview=[]`, `ragHitsCount=8`.
- **Verdict** : **preuve partielle / condition non satisfaite**. Un provider LLM a été appelé avec succès côté transport (gemini), mais `inferConnections` n'a produit aucun candidat LLM (`source` reste `graph`, aucune Evidence `llm`). La condition de résolution de la dette (`source=llm` + Evidence `llm`) n'est pas satisfaite.
- **Impact UI** : aucun changement (`diagnostics/page.tsx` reste `useLlm:false`).
- **Dette** : `docs/etat/DETTES.md` — `D-NET-INFERENCE-LLM-NON-PROUVE`.
- **Limites** : réponse LLM brute non capturée (script de preuve ne loggue pas le contenu) ; pas de retry (interdit par prompt) ; consommation tokens observée 4788 total.
