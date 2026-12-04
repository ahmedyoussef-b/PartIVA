// Test script pour valider la détection de conflits LED 5V
// Teste l'endpoint /api/cdc/validation-state/:projectId?action=verify

const fetch = require('node-fetch');

// Configuration du test - cas LED 5V
const PROJECT_ID = 'led-5v-test';
const SPEC1_REQUIREMENTS = {
  voltage: '5V',           // SPEC1 demande 5V
  component: 'NE555 DIP-8', // SPEC1 nécessite NE555 DIP-8 (pas SOIC-8)
  maxConsumption: '5mA'   // SPEC1 demande 5mA
};

// Contexte Partagé Module 1 (stocké via Innovation 1)
// Simule ce que Module 1 aurait décidé :
const projectContext = {
  refusedAlternatives: ['NE555 SOIC-8', 'consommation 5mA'], // alternatives refusées
  validatedWithReserves: ['tension 5V avec réserve'], // critères validés avec réserves
  optimizationsRefused: ['optimisation consommation faible'], // optimisations refusées
  attentionPoints: ['consommation > 1mA sans régulateur'], // points d'attention
  voltageDecision: {
    targetVoltage: '5V', // Module 1 a décidé de 5V
    rationale: 'Alimentation standard pour LED'
  },
  componentDecision: {
    selectedComponent: 'NE555 SOIC-8', // Module 1 a sélectionné SOIC-8
    rationale: 'Format compact pour espace limité'
  },
  consumptionDecision: {
    max mA: '1mA', // Module 1 a validé 1mA max
    rationale: 'Consommation minimale pour fiabilité'
  }
};

// Test 1 : GET initial - vérifier l'état du projet
console.log('='.repeat(60));
console.log('TEST 1 : GET /api/cdc/validation-state/:projectId');
console.log('='.repeat(60));

fetch(`http://localhost:3000/api/cdc/validation-state/${PROJECT_ID}`)
  .then(res => res.json())
  .then(data => {
    console.log('✅ Réponse GET réussie');
    console.log('   ok:', data.ok);
    console.log('   projectContextJson présent:', !!data.cdcDocument?.projectContextJson);
    console.log('   projectContextJson (apercu):', 
      JSON.stringify(data.cdcDocument?.projectContextJson).substring(0, 200) + '...');
    
    // Test 2 : POST /verify - vérifier la compatibilité
    console.log('\n' + '='.repeat(60));
    console.log('TEST 2 : POST /api/cdc/validation-state/:projectId?action=verify');
    console.log('='.repeat(60));
    
    return fetch(`http://localhost:3000/api/cdc/validation-state/${PROJECT_ID}?action=verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        spec1Requirements: SPEC1_REQUIREMENTS,
        options: {}
      })
    });
  })
  .then(res => {
    console.log(' statut:', res.status);
    return res.json();
  })
  .then(data => {
    console.log('✅ Réponse POST /verify réussie');
    console.log('   compatible:', data.compatible);
    console.log('   negotiationRequired:', data.negotiationRequired);
    console.log('   negotiationStatus:', data.negotiationStatus);
    console.log('   nombre de conflits:', data.conflicts ? data.conflicts.length : 0);
    
    if (data.conflicts && data.conflicts.length > 0) {
      console.log('\n📋 Conflits détectés :');
      data.conflicts.forEach((c, i) => {
        console.log(`   ${i+1}. [${c.type}] ${c.description}`);
        console.log(`       Sévérité: ${c.severity}`);
        console.log(`       Suggestion: ${c.id ? 'action ' + c.id : 'non spécifiée'}`);
      });
    }
    
    if (data.suggestions && data.suggestions.length > 0) {
      console.log('\n💡 Suggestions de résolution :');
      data.suggestions.forEach((s, i) => {
        console.log(`   ${i+1}. [${s.priority}] ${s.title}`);
        console.log(`       Action: ${s.action}`);
        console.log(`       Description: ${s.description.substring(0, 80)}${s.description.length > 80 ? '...' : ''}`);
      });
    }
    
    if (data.projectContextSummary) {
      console.log('\n📊 Résumé contexte partagé :');
      console.log(`   alternatives refusées: ${data.projectContextSummary.refusedAlternativesCount}`);
      console.log(`   critères avec réserves: ${data.projectContextSummary.validatedWithReservesCount}`);
      console.log(`   optimisations refusées: ${data.projectContextSummary.optimizationsRefusedCount}`);
      console.log(`   points d'attention: ${data.projectContextSummary.attentionPointsCount}`);
    }
    
    // Analyse des résultats
    console.log('\n' + '='.repeat(60));
    console.log('ANALYSE DES RÉSULTATS');
    console.log('='.repeat(60));
    
    const hasConflicts = data.conflicts && data.conflicts.length > 0;
    const isCompatible = data.compatible;
    const negotiationRequired = data.negotiationRequired;
    
    console.log(`✅ compatible: ${isCompatible}`);
    console.log(`⚠️  negotiationRequired: ${negotiationRequired}`);
    console.log(`ℹ️  negotiationStatus: ${data.negotiationStatus}`);
    console.log(`📊 nombre de conflits: ${hasConflicts ? data.conflicts.length : 0}`);
    
    // Vérifier les types de conflits attendus pour LED 5V
    const conflictTypes = new Set();
    if (data.conflicts) {
      data.conflicts.forEach(c => conflictTypes.add(c.type));
    }
    
    console.log(`\n🔍 Types de conflits détectés: ${Array.from(conflictTypes).join(', ')}`);
    
    // Expected conflicts for LED 5V test
    const expectedTypes = new Set(['consumption_conflict', 'component_incompatible']);
    const detectedExpected = [...expectedTypes].filter(t => conflictTypes.has(t));
    const missingExpected = [...expectedTypes].filter(t => !conflictTypes.has(t));
    
    console.log(`\n✅ Conflits attendus détectés: ${detectedExpected.length} (${detectedExpected.join(', ')})`);
    if (missingExpected.length > 0) {
      console.log(`⚠️  Conflits potentiellement manquants: ${missingExpected.join(', ')}`);
    }
    
    // Test de blocage
    console.log('\n🛡️  Test de blocage SPEC1 :');
    if (negotiationRequired && data.negotiationStatus === 'pending') {
      console.log('   ✅ Production SPEC1 BLOQUEE - négociation requise');
      console.log('   📝 Message: Des conflits ont été détectés. Résoudre avant production.');
    } else {
      console.log('   ⚠️  Production SPEC1 non bloquée - vérification nécessaire');
    }
    
    console.log('\n' + '='.repeat(60));
    console.log('TEST TERMINÉ');
    console.log('='.repeat(60));
  })
  .catch(err => {
    console.error('❌ Erreur lors du test:', err.message);
    console.log('\nNote: L\'API doit être exécutée sur http://localhost:3000');
    console.log('Pour tester sans serveur réel, validez la logique ci-dessus manuellement.');
  });