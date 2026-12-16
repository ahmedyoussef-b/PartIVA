import fs from 'node:fs';
// DETTES
{
  const p='docs/etat/DETTES.md';
  let d=fs.readFileSync(p,'utf8');
  if(!d.includes('D-MGF-J1-CLEARANCE-BORD')){
    const anchor = "### `D-MGF-E2-RULES-NON-PROUVE`";
    const entry = `### \`D-MGF-J1-CLEARANCE-BORD\` — Clearance bord J1 insuffisante (connecteur) (Basse)

- **Statut :** Résolu (2026-12-16)
- **Constat (2026-12-16, \`9e86893\` spec):** J1 (\`x=3.0,y=39,rot=0,fixed\`, board 70x55 origin 0,0) avait distance centre-bord gauche 3.0mm < 125 mil (3.175mm), déficit 0.175mm. Règle E.2 \`checkBoardClearance\` (centre-bord).
- **Correction (2026-12-16, arbitrage coordinateur: mise à jour contrôlée, pas de re-optimisation):** \`placement-state.json\` J1 \`x: 3.0 -> 3.18\` (y/rot/status inchangés). Re-validation: \`checkBoardClearance_J1.ok=true\` (3.18mm >= 3.175mm), \`clearance_bord\` OK en évaluation complète. Test \`assembly-rules.test.ts\` +1 cas (14/14).
- **Preuves:** \`docs/sessions/preuves/2026-12-15/MGF-J1-CLEARANCE-SPEC/RAPPORT.md\`, \`docs/sessions/preuves/2026-12-15/MGF-J1-CLEARANCE-FIX/RAPPORT.md\`, \`runtime.json\`, \`before-after.json\`.
- **Limite:** correction runtime sur \`data/pcb-flux/.../placement-state.json\` (gitignored, non versionnée); DESIGN1 source J1 inchangé (xMm=6,yMm=24).

`;
    if(!d.includes(anchor)) throw new Error('anchor not found');
    d=d.replace(anchor, entry + anchor);
    fs.writeFileSync(p,d,'utf8');
    console.log('DETTES_OK');
  } else { console.log('DETTES_ALREADY'); }
}
// ETAT
{
  const p='docs/etat/ETAT_COURANT.md';
  let d=fs.readFileSync(p,'utf8');
  if(d.includes('D-MGF-J1-CLEARANCE-BORD')) { console.log('ETAT_ALREADY'); }
  else {
    const idx = d.indexOf('**MGF-AXES-6-8-9 (2026-12-16');
    if(idx<0) { console.log('ETAT_NO_MATCH'); }
    else {
      const end = d.indexOf('\n', idx);
      const insert = "\n\n**MGF-J1-CLEARANCE-FIX (2026-12-16, clos) :** J1 (connecteur, fixed) corrigé par mise à jour contrôlée `placement-state.json` (gitignored) `x: 3.0 -> 3.18` (y=39, rot=0). Re-validation E.2: `checkBoardClearance_J1.ok=true` (3.18mm >= 3.175mm), `clearance_bord` OK. Test `assembly-rules.test.ts` 14/14 PASS. Dette `D-MGF-J1-CLEARANCE-BORD` close. DESIGN1 source inchangé.";
      d = d.slice(0,end) + insert + d.slice(end);
      fs.writeFileSync(p,d,'utf8');
      console.log('ETAT_OK');
    }
  }
}
