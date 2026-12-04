// Ajouter une règle via l'API
const axios = require('axios');

const rule = {
  name: 'Fréquence NE555 astable',
  category: 'C1',
  formula: 'f = 1.44/((R1+2*R2)*C)',
  inputs: [{ name: 'R1', type: 'number' }, { name: 'R2', type: 'number' }, { name: 'C', type: 'number' }],
  outputs: [{ name: 'f', type: 'number' }],
  constraints: 'R1 > 0, R2 > 0, C > 0',
  source: 'Test enrichisseur',
  version: 1,
  status: 'active'
};

axios.post('http://localhost:3000/api/rules', rule)
  .then(response => {
    console.log('✅ Réponse:', response.data);
  })
  .catch(error => {
    console.error('❌ Erreur:', error.message);
  });