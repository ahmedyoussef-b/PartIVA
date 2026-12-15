const fs=require('fs');
const p='docs/etat/DETTES.md';
let d=fs.readFileSync(p,'utf8');
const old = `- **Condition de résolution :** aligner la documentation d'état v8.40/ETAT_COURANT avec l'état réel ou expliquer l'omission.`;
if(!d.includes(old)) throw new Error('anchor not found');
const add = `

### \`D-MGF-E2-RULES-NON-PROUVE\` — Règles d'assemblage E.2 non prouvées en runtime UI (Moyenne)

- **Statut :** Active
- **Cause (2026-12-16, MGF Phase E.2) :** 6 règles E.2 (courtyard IPC-7351 Level B proxy, clearance bord centre-bord, orientation, THT/connexion bord heuristique, tombstoning, via-in-pad) implémentées dans \`src/lib/pcb/assembly-rules.ts\` et intégrées dans \`place-component/route.ts\` (champ \`assemblyRules\`, best-effort). Preuve runtime obtenue par script direct sur état \`cmxcgfelq00002ofc4sty18if\` (pas d'appel HTTP/UI canvas). C3/non-chevauchement reste non vérifiable visuellement.
- **Preuves :** \`src/lib/pcb/assembly-rules.ts\`, \`src/lib/pcb/assembly-rules.test.ts\`, \`docs/sessions/preuves/2026-12-15/MGF-PHASE-E2/runtime.json\`, \`RAPPORT.md\`.
- **Condition de résolution :** preuve HTTP/UI sur route place-component + validation canvas/C3 avec capture.

### \`D-MGF-E2-RULES-FILE-ONLY\` — Règles d'assemblage E.2 sans persistance Prisma dédiée (Basse)

- **Statut :** Active
- **Cause (2026-12-16, MGF Phase E.2) :** résultats \`assemblyRules\` retournés en réponse API (additif) et calculés à la volée; pas de persistance Prisma dédiée (A6 non validé).
- **Preuves :** \`src/app/api/pcb/flux/place-component/route.ts\`, \`docs/sessions/preuves/2026-12-15/MGF-PHASE-E2/runtime.json\`.
- **Condition de résolution :** persister résultats E.2 dans modèle dédié après validation A6.`;
d = d.replace(old, old + add);
fs.writeFileSync(p,d,'utf8');
console.log('ok');
