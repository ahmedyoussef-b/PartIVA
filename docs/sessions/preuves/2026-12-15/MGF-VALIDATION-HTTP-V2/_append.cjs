const fs=require('fs');
const p='docs/etat/DETTES.md';
const s = `
### \`D-MGF-RATIONALES-STALE\` — Rationales cascade stale/incohérentes avec géométrie (Basse)

- **Statut :** Active
- **Cause (2026-12-16, MGF-VALIDATION-HTTP + DIAG) :** \`placement-state.json\` (projet \`cmxcgfelq00002ofc4sty18if\`) contient des rationales \`cascade_revalidated\` pour R1/R2/C1/C2 indiquant des distances pins 36.0/38.8/36.5/34.1 mm > 5/10 mm, alors que le calcul pin-à-pin (offsets \`pin-offsets.ts\`, coords before/after) donne ~2.000 mm avant move et ~3.606 mm après move (<= seuils). Incohérence texte/géométrie non expliquée.
- **Preuves :** \`docs/sessions/preuves/2026-12-15/MGF-VALIDATION-HTTP/before.json\`, \`after.json\`, \`RAPPORT.md\`; \`docs/sessions/preuves/2026-12-15/MGF-DIAG-CASCADE/RAPPORT.md\`; calcul \`docs/sessions/preuves/2026-12-15/MGF-VALIDATION-HTTP-V2/_calc.ps1\`.
- **Condition de résolution :** identifier source des rationales stale (ancien run / mapping / unité) et corriger génération ou purge; preuve par test + état runtime cohérent.

### \`D-MGF-FALLBACK-SOURCE-INCOHERENT\` — Source fallback affichée alors qu'un appel LLM est loggé (Basse)

- **Statut :** Active
- **Cause (2026-12-16, MGF-VALIDATION-HTTP) :** POST \`/api/pcb/flux/place-component\` (ref=U1) a produit un log serveur \`[LLM:usage] gemini-3.5-flash-lite total=1285\` mais la réponse JSON indique \`source:"fallback"\` et rationale "Placement déterministe de repli (LLM indisponible)". Le code permet un appel LLM puis rejet verdict/parsing => fallback; le message est trompeur.
- **Preuves :** \`docs/sessions/preuves/2026-12-15/MGF-VALIDATION-HTTP/response-b4.json\`, \`RAPPORT.md\` (log serveur), \`src/app/api/pcb/flux/place-component/route.ts\`.
- **Condition de résolution :** distinguer "LLM indisponible/erreur" vs "LLM appelé mais verdict rejeté" dans source/rationale; preuve par test/log.

### \`D-MGF-VALIDATION-C3-NON-VERIFIABLE\` — Validation chevauchement C3 non vérifiable sans UI/bbox (Basse)

- **Statut :** Active
- **Cause (2026-12-16, MGF-VALIDATION-HTTP) :** La validation empilement a été faite par HTTP/fichiers (\`placement-state.json\`) sans navigateur OpenCode attaché ni canvas Tauri pilotable. \`placement-state.json\` ne contient pas les dimensions/footprints bbox; C3 (aucun chevauchement) non vérifiable arithmétiquement de façon complète.
- **Preuves :** \`docs/sessions/preuves/2026-12-15/MGF-VALIDATION-HTTP/RAPPORT.md\`.
- **Condition de résolution :** validation UI manuelle/canvas ou calcul bbox à partir footprints/dimensions avec preuve capturée.

### \`D-MGF-ETAT-R3-NON-DOCUMENTE\` — R3 fixed non documenté dans état v8.40 (Basse)

- **Statut :** Active
- **Cause (2026-12-16, MGF-VALIDATION-HTTP) :** Le prompt/état attendu listait 8 fixed dont R1/R2/C1/C2/D1/J1/U1 mais omettait explicitement R3; l'état réel \`before.json\` contient R3 (12,8,rot0,fixed,score 76.6). Écart documentaire mineur.
- **Preuves :** \`docs/sessions/preuves/2026-12-15/MGF-VALIDATION-HTTP/before.json\`, \`RAPPORT.md\`.
- **Condition de résolution :** aligner la documentation d'état v8.40/ETAT_COURANT avec l'état réel ou expliquer l'omission.
`;
fs.appendFileSync(p,s,'utf8');
console.log('ok');
