// Write test content to the normalized doc
const fs = require('fs');
const path = require('path');
const content = '# Fréquence NE555 astable\n\nf = 1.44/((R1+2*R2)*C)\n\nR1 = 47000\nR2 = 47000\nC = 10000\n\n# Résistance de limitation LED\n\nV_alim = 5\nV_LED = 2\nI_LED = 0.02';
const filePath = path.join(__dirname, 'src', 'data', 'normalized', '2026-12-04', 'document-metadata', 'content.md');
fs.writeFileSync(filePath, content, 'utf-8');
console.log('Content written');