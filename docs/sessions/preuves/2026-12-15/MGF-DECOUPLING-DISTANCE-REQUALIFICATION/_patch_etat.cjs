const fs=require('fs');
const p='docs/etat/ETAT_COURANT.md';
let d=fs.readFileSync(p,'utf8');
const marker = "**MGF (dette active ajoutée O4) :** `D-MGF-DECOUPLING-DISTANCE` (Moyenne) - C2 à 21.63 mm de U1 (> 5 mm, règle DESIGN1), écart placement à traiter en E.2/E.3 (regroupement/découplage).";
if(d.includes(marker)){
  const neu = "**MGF (dette requalifiée 2026-12-16) :** `D-MGF-DECOUPLING-DISTANCE` (Moyenne, résolution partielle) - DESIGN1 source centre-à-centre 21.63 mm > 5 mm (inchangé) MAIS runtime pin-à-pin C2.1-U1.8 = 3.606 mm <= 5 mm (contrainte E.1 satisfaite, preuve V2/analyse `c04a1cf`). Référentiel ambigu (DESIGN1 figé vs runtime) tracé par `D-MGF-DECOUPLING-REFERENTIEL-AMBIGU` (Basse).";
  d=d.replace(marker, neu);
  fs.writeFileSync(p,d,'utf8');
  console.log('REPLACED');
} else {
  // fallback: replace the line containing the marker text
  const start = d.indexOf('**MGF (dette active ajoutée O4) :** `D-MGF-DECOUPLING-DISTANCE`');
  if(start<0){ console.log('NOT_FOUND'); process.exit(1); }
  const end = d.indexOf('\n', start);
  const neu = "**MGF (dette requalifiée 2026-12-16) :** `D-MGF-DECOUPLING-DISTANCE` (Moyenne, résolution partielle) - DESIGN1 source centre-à-centre 21.63 mm > 5 mm (inchangé) MAIS runtime pin-à-pin C2.1-U1.8 = 3.606 mm <= 5 mm (contrainte E.1 satisfaite, preuve V2/analyse `c04a1cf`). Référentiel ambigu (DESIGN1 figé vs runtime) tracé par `D-MGF-DECOUPLING-REFERENTIEL-AMBIGU` (Basse).";
  d=d.slice(0,start)+neu+d.slice(end);
  fs.writeFileSync(p,d,'utf8');
  console.log('REPLACED_FALLBACK');
}
