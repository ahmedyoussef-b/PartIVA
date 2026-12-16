const fs=require('fs');

// DETTES
{
  const p='docs/etat/DETTES.md';
  let d=fs.readFileSync(p,'utf8');
  const anchor = "- **Condition de résolution :** convention `MGF-E3-*` utilisée pour MGF; renommer/référencer explicitement dans docs futures.";
  const add = `

### \`D-MGF-RAGHITS-NON-PERSISTE\` — ragHitsCount MGF non persisté dans placement-state (Moyenne)

- **Statut :** Partiellement résolu (mécanisme livré, preuve RAG réel manquante)
- **Cause (2026-12-16, MGF-AXES-6-8-9) :** \`PlacementState.ragHitsCount\` ajouté + \`place-component/route.ts\` renseigne \`state.ragHitsCount = mappedRagHits.length\` avant sauvegarde. Preuve script direct montre champ absent sur ancien état puis supporté par refresh/build; pas de preuve runtime HTTP avec RAG>0 capturée.
- **Preuves :** \`src/lib/pcb/placement-state.ts\`, \`src/app/api/pcb/flux/place-component/route.ts\`, \`src/lib/pcb/placement-state.test.ts\`, \`docs/sessions/preuves/2026-12-15/MGF-AXES-6-8-9/runtime.json\`.
- **Condition de résolution :** capture runtime (HTTP ou script) montrant \`ragHitsCount > 0\` sur un appel place-component avec RAG actif.

### \`D-MGF-ITERATION0-NON-PERSISTEE\` — Itération 0 (snapshot initial DESIGN1) absente (Moyenne)

- **Statut :** Partiellement résolu (mécanisme livré)
- **Cause (2026-12-16, MGF-AXES-6-8-9) :** \`buildPlacementState\` crée \`iteration0\` (at/source/design1/components). \`refreshPlacementState\` préserve l'itération 0 existante. États anciens sans iteration0 sont backfillables via refresh/init (preuve script).
- **Preuves :** \`src/lib/pcb/placement-state.ts\`, \`src/lib/pcb/placement-state.test.ts\`, \`docs/sessions/preuves/2026-12-15/MGF-AXES-6-8-9/runtime.json\`.
- **Condition de résolution :** preuve runtime sur état réel persisté montrant \`iteration0\` présent après init/refresh.

### \`D-UI-BADGE-DEGRADE-ABSENT\` — Badge mode dégradé absent (Basse)

- **Statut :** Partiellement résolu (UI ajoutée, preuve UI manquante)
- **Cause (2026-12-16, MGF-AXES-6-8-9) :** badge conditionnel ajouté dans \`workflow-steps.tsx\` (data-testid \`workflow-placement-degraded-badge\`) quand \`placed[].source === 'fallback'\`. Pas de preuve navigateur/canvas.
- **Preuves :** \`src/app/admin/pcb/[projectId]/workflow/workflow-steps.tsx\`, typecheck EXIT 0.
- **Condition de résolution :** preuve UI/runtime montrant le badge lors d'un placement fallback.

### \`D-UI-VALIDER-EMPLACEMENT-AMBIGU\` — Axe 7 "Valider emplacement" ambigu (Basse)

- **Statut :** Active (reporté)
- **Cause (2026-12-16, clarification axes 6-10) :** bouton "Valider emplacement" existe déjà et est actif (POST /api/pcb/flux/place-component). Le comportement "réactiver" attendu n'est pas spécifié.
- **Preuves :** \`docs/sessions/preuves/2026-12-15/MGF-AXES-6-10-CLARIFICATION/RAPPORT.md\`.
- **Condition de résolution :** spécifier le comportement attendu puis implémenter.

### \`D-MGF-CONGESTION-RETALONNAGE-SANS-CIBLE\` — Axe 10 réétalonnage congestion sans valeurs cibles (Basse)

- **Statut :** Active (reporté)
- **Cause (2026-12-16, clarification axes 6-10) :** \`ROUTABILITY_GRID=10\`, \`ROUTABILITY_CELL_CAPACITY_MM=10\`, \`ROUTABILITY_DENSITY_THRESHOLD=0.8\` codés en dur (placement-verify.ts) et confirmés DECISIONS:1007; aucune valeur cible de réétalonnage.
- **Preuves :** \`src/lib/pcb/placement-verify.ts\`, \`docs/etat/DECISIONS.md:1007\`, \`docs/sessions/preuves/2026-12-15/MGF-AXES-6-10-CLARIFICATION/RAPPORT.md\`.
- **Condition de résolution :** fournir valeurs cibles puis implémenter le réétalonnage avec tests.`;
  if(!d.includes(anchor)) throw new Error('anchor not found');
  if(!d.includes('D-MGF-RAGHITS-NON-PERSISTE')) d=d.replace(anchor, anchor+add);
  fs.writeFileSync(p,d,'utf8');
  console.log('DETTES_OK');
}

// ROADMAP
{
  const p='docs/roadmap/ROADMAP_EVOLUTION.md';
  let d=fs.readFileSync(p,'utf8');
  const section = `

## MGF-AXES-6-8-9 - ragHitsCount, itération 0, badge dégradé (2026-12-16)

- **Axe 6** : \`PlacementState.ragHitsCount\` ajouté (pattern CDC count). \`place-component/route.ts\` renseigne le count des hits RAG mappés avant sauvegarde.
- **Axe 8** : \`iteration0\` (snapshot initial DESIGN1: at/source/components ref,x,y,rotation) créé dans \`buildPlacementState\`, préservé par \`refreshPlacementState\` (backfill possible sur états existants).
- **Axe 9** : badge UI "Mode dégradé: placement déterministe (fallback LLM)" dans \`workflow-steps.tsx\` quand \`placed[].source === 'fallback'\` (data-testid \`workflow-placement-degraded-badge\`).
- **Tests** : placement-state 12/12 PASS (dont 2 nouveaux axes 6/8). PCB+CDC non-régression 62 fichiers / 610 tests PASS. Typecheck EXIT 0.
- **Preuve runtime script** : état réel \`cmxcgfelq00002ofc4sty18if\` avant sans iteration0/ragHitsCount; refresh backfill iteration0 (8 composants, source design1). \`runtime.json\`.
- **Axes reportés** : Axe 7 "Valider emplacement" ambigu (bouton déjà actif) ; Axe 10 réétalonnage congestion sans valeurs cibles. Dettes Basse tracées.
- **Dettes** : \`D-MGF-RAGHITS-NON-PERSISTE\` partiel, \`D-MGF-ITERATION0-NON-PERSISTEE\` partiel, \`D-UI-BADGE-DEGRADE-ABSENT\` partiel, \`D-UI-VALIDER-EMPLACEMENT-AMBIGU\` active, \`D-MGF-CONGESTION-RETALONNAGE-SANS-CIBLE\` active.
`;
  if(!d.includes('## MGF-AXES-6-8-9')){
    const m=d.indexOf('## CDC Intelligence Engine');
    if(m>0) d=d.slice(0,m)+section+d.slice(m); else d+=section;
  }
  fs.writeFileSync(p,d,'utf8');
  console.log('ROADMAP_OK');
}

// ETAT
{
  const p='docs/etat/ETAT_COURANT.md';
  let d=fs.readFileSync(p,'utf8');
  const needle='**Prochaine étape MGF:** backlog axes 6-10 v8.40 (ragHits persistés, Valider emplacement, itération 0, badge dégradé, proxy congestion) — lot séparé; validation UI C3 manuelle reste ouverte.';
  const replacement = `**MGF-AXES-6-8-9 (2026-12-16, clos code+tests+preuve script) :** axe 6 ragHitsCount persisté (pattern CDC count), axe 8 iteration0 snapshot DESIGN1 (build+refresh backfill), axe 9 badge dégradé UI (fallback). Tests placement-state 12/12; PCB+CDC 62/610 PASS; typecheck EXIT 0. **Axes reportés:** 7 "Valider emplacement" ambigu (bouton déjà actif), 10 congestion sans valeurs cibles (dettes Basse). **Prochaine étape MGF:** arbitrage axes 7/10 + validation UI C3 manuelle + D-MGF-DECOUPLING-DISTANCE.`;
  if(!d.includes('MGF-AXES-6-8-9 (2026-12-16') && d.includes(needle)) d=d.replace(needle, replacement);
  fs.writeFileSync(p,d,'utf8');
  console.log('ETAT_OK');
}
