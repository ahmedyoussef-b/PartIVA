const fs=require('fs');

// ETAT
{
  const p='docs/etat/ETAT_COURANT.md';
  let d=fs.readFileSync(p,'utf8');
  const old = "**MGF (dette active ajoutée O4) :** `D-MGF-DECOUPLING-DISTANCE` (Moyenne) - C2 à 21.63 mm de U1 (> 5 mm, règle DESIGN1), écart placement à traiter en E.2/E.3 (regroupement/découplage).";
  const neu = "**MGF (dette requalifiée 2026-12-16) :** `D-MGF-DECOUPLING-DISTANCE` (Moyenne, résolution partielle) - DESIGN1 source centre-à-centre 21.63 mm > 5 mm (inchangé) MAIS runtime pin-à-pin C2.1-U1.8 = 3.606 mm <= 5 mm (contrainte E.1 satisfaite, preuve V2/analyse `c04a1cf`). Référentiel ambigu (DESIGN1 figé vs runtime) tracé par `D-MGF-DECOUPLING-REFERENTIEL-AMBIGU` (Basse).";
  if(d.includes(old)) d=d.replace(old, neu);
  else if(!d.includes('dette requalifiée 2026-12-16')) console.log('ETAT_NO_MATCH');
  fs.writeFileSync(p,d,'utf8');
  console.log('ETAT_OK');
}

// ROADMAP
{
  const p='docs/roadmap/ROADMAP_EVOLUTION.md';
  let d=fs.readFileSync(p,'utf8');
  const section = `

## MGF - Découplage C2-U1 (requalification, 2026-12-16)

- **Analyse** \`c04a1cf\` (\`docs/sessions/preuves/2026-12-15/MGF-DECOUPLING-DISTANCE-SPEC/RAPPORT.md\`): DESIGN1 source C2(38,8)/U1(20,20) = centre-à-centre 21.633mm (>5). Runtime actuel U1(35,30.5)/C2(43.31,23.69) = pin-à-pin C2.1-U1.8 3.606mm <= 5mm (contrainte E.1 satisfaite).
- **Arbitrage (coordinateur, 2026-12-16)**: référentiel runtime pin-à-pin fait foi.
- **\`D-MGF-DECOUPLING-DISTANCE\`** requalifiée "résolution partielle" (Moyenne): runtime OK, DESIGN1 source inchangé.
- **Nouvelle dette**: \`D-MGF-DECOUPLING-REFERENTIEL-AMBIGU\` (Basse) — clarifier DESIGN1 figé vs mis à jour / centre-à-centre vs pin-à-pin.
`;
  if(!d.includes('## MGF - Découplage C2-U1 (requalification, 2026-12-16)')){
    const m=d.indexOf('## CDC Intelligence Engine');
    if(m>0) d=d.slice(0,m)+section+d.slice(m); else d+=section;
  }
  fs.writeFileSync(p,d,'utf8');
  console.log('ROADMAP_OK');
}
