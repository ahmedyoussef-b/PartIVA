const fs=require('fs');
const p='docs/etat/DETTES.md';
let d=fs.readFileSync(p,'utf8');
const anchor = "- **Condition de résolution :** persister résultats E.2 dans modèle dédié après validation A6.";
if(!d.includes(anchor)) throw new Error('anchor not found');
const add = `

### \`D-MGF-E3-RULES-NON-PROUVE\` — Règles de qualité MGF-E3-a non prouvées en runtime UI (Moyenne)

- **Statut :** Active
- **Cause (2026-12-16, MGF-E3-a) :** 6 domaines qualité (regroupement fonctionnel, séparation thermique, fiduciaux, HPWL affinée, cache MGF, feedback loop) implémentés dans \`src/lib/pcb/quality-rules.ts\` et intégrés à \`place-component\` (champ \`qualityRules\`, best-effort). Preuve runtime script direct sur état \`cmxcgfelq00002ofc4sty18if\` avec design chargé (HPWL=243.05mm). Pas de preuve UI/canvas.
- **Preuves :** \`src/lib/pcb/quality-rules.ts\`, \`src/lib/pcb/quality-rules.test.ts\`, \`docs/sessions/preuves/2026-12-15/MGF-PHASE-E3/runtime.json\`, \`RAPPORT.md\`.
- **Condition de résolution :** preuve HTTP/UI route place-component + validation visuelle canvas.

### \`D-MGF-E3-RULES-FILE-ONLY\` — Résultats MGF-E3-a sans persistance Prisma dédiée (Basse)

- **Statut :** Active
- **Cause (2026-12-16, MGF-E3-a) :** résultats calculés à la volée; cache en mémoire process; feedback loop en JSONL fichier. Pas de persistance Prisma (A6 non validé).
- **Preuves :** \`src/lib/pcb/quality-rules.ts\`, \`src/app/api/pcb/flux/place-component/route.ts\`.
- **Condition de résolution :** persister résultats/cache/feedback dans modèle dédié après validation A6.

### \`D-MGF-E3-NOMMAGE-COLLISION-NET\` — Collision nommage E.3 NET vs MGF (Basse)

- **Statut :** Active
- **Cause (2026-12-16, MGF-E3-a) :** ROADMAP utilise \`E.3-*\` pour LOTS NET Intelligence Engine et aussi "Phase E.3" pour règles de qualité MGF. Risque de confusion docs/commits.
- **Preuves :** \`docs/roadmap/ROADMAP_EVOLUTION.md:711,827+\`, \`docs/sessions/preuves/2026-12-15/MGF-PHASE-E3-SPEC/RAPPORT.md\`.
- **Condition de résolution :** convention \`MGF-E3-*\` utilisée pour MGF; renommer/référencer explicitement dans docs futures.`;
d = d.replace(anchor, anchor + add);
fs.writeFileSync(p,d,'utf8');
console.log('ok');
