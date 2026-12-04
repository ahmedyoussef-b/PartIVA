# Innovation 2 Option B — Cache de Calcul via projectContextJson

## Objectif
Implémenter un cache de calcul pour éviter les recalculs inutiles, en utilisant le champ `projectContextJson` déjà existant dans `CdcDocument`, sans modifier le schéma Prisma.

## Structure du calculationCache à ajouter dans projectContextJson

Le `projectContextJson` stockera désormais un nouveau bloc en haut du JSON :

```json
{
  "calculationCache": {
    "lastCalculated": "2026-12-04T10:30:00Z",   // Horodatage du dernier calcul
    "ttlSeconds": 3600,                         // Time To Live (1 heure par défaut)
    "formula": "voltage_resistance_led",        // Formule ou critère calculé
    "parameters": {
      "voltage": "5V",
      "current": "20mA",
      "resistance": "270Ω",
      "capacitance": "10µF"
    },
    "result": {
      "powerConsumption": "1mW",
      "efficiency": "85%",
      "temperature": "45°C"
    },
    "componentSpec": {
      "partNumber": "NE555",
      "package": "SOIC-8",
      "rating": "150mA"
    },
    "validation": {
      "checkedBy": "module_2",
      "checkDate": "2026-12-04T10:29:00Z",
      "status": "valid" | "stale" | "invalid"
    }
  },
  "refusedAlternatives": [...],
  "validatedWithReserves": [...],
  "optimizationsRefused": [...],
  "attentionPoints": [...]
}
```

## 🛠️ Modifications requises

### 1. Mise à jour de l'API `/api/cdc/validation-state/route.ts`

**GET** : Inclure `calculationCache` dans la réponse (déjà opérationnel car `projectContextJson` est retourné tel quel)

**POST** : Accepter et stocker `calculationCache` dans le body

**Modifications dans handleVerifyCompatibility** : Transmettre le `calculationCache` dans le rapport de compatibilité

### 2. Modifications dans `/api/pcb/requirements/validate/route.ts`

Lors de la validation finale, lire le `calculationCache` pour :
- Vérifier si les valeurs sont encore valides (basé sur `ttlSeconds`)
- Réutiliser les derniers calculs au lieu de recalculer
- Stocker les nouveaux calculs en fin de processus

### 3. Modifications dans `CdcValidationChecklist.tsx`

Ajouter une section "Cache de calcul" dans l'interface :
- Afficher la dernière calculatrice et sa date
- Bouton "Rafraîchir le cache" si expiré
- Stockage automatique quand un critère est modifié via `mettreÀJourProjetContext`

### 4. Backward compatibility

Si `calculationCache` n'existe pas encore (anciens projets) :
- Initialiser par défaut : `{ lastCalculated: null, ttlSeconds: 3600, formula: null, parameters: {}, result: {}, componentSpec: {}, validation: {} }`
- Le système traitera cela comme "pas de cache" et recalculera toujours

## 📡 Exemples d'utilisation

### GET /api/cdc/validation-state/:projectId

```json
{
  "ok": true,
  "projectId": "led-5v-test",
  "criteria": {...},
  "cdcDocument": {
    "version": 3,
    "statut": "VALIDE",
    "projectContextJson": {
      "calculationCache": {
        "lastCalculated": "2026-12-04T10:30:00Z",
        "ttlSeconds": 3600,
        "formula": "led_current_limit",
        "parameters": {
          "voltage": "5V",
          "current": "20mA",
          "resistance": "270Ω"
        },
        "result": {
          "powerConsumption": "1mW",
          "efficiency": "85%"
        },
        "validation": {
          "checkedBy": "module_2",
          "checkDate": "2026-12-04T10:29:00Z",
          "status": "valid"
        }
      },
      "refusedAlternatives": ["3v3 direct"],
      "validatedWithReserves": ["tension stable"],
      "optimizationsRefused": ["consommation minimale"],
      "attentionPoints": ["consommation > 1mA sans régulateur"]
    }
  }
}
```

### POST /api/cdc/validation-state/:projectId (avec action: update)

```json
{
  "action": "update",
  "criteria": {
    "critere_2": { "verdict": "vert", "detail": "5V compatible" },
    "critere_3": { "verdict": "vert", "detail": "unités cohérentes" }
  },
  "projectContextJson": {
    "calculationCache": {
      "lastCalculated": "2026-12-04T11:00:00Z",   // Mis à jour
      "ttlSeconds": 3600,
      "formula": "voltage_resistance_led",
      "parameters": {
        "voltage": "5V",
        "current": "20mA",
        "resistance": "270Ω"
      },
      "result": {
        "powerConsumption": "1mW",
        "efficiency": "85%"
      },
      "validation": {
        "checkedBy": "module_2",
        "checkDate": "2026-12-04T11:00:00Z",
        "status": "valid"
      }
    },
    "refusedAlternatives": [],
    "validatedWithReserves": [],
    "optimizationsRefused": [],
    "attentionPoints": []
  }
}
```

### Utilisation dans Module 2 (avant génération SPEC1)

```javascript
// Lecture du cache depuis l'API
const cacheRes = await fetch(`/api/cdc/validation-state/${projectId}`, {
  method: 'GET'
});
const data = await cacheRes.json();
const cache = data.cdcDocument?.projectContextJson?.calculationCache;

// Vérifier si le cache est valide (pas expiré)
const isCacheValid = cache && 
  (cache.ttlSeconds === undefined || 
   (new Date() - new Date(cache.lastCalculated)) / 1000 < cache.ttlSeconds);

// Si cache valide, réutiliser les résultats
if (isCacheValid && cache.result && cache.parameters) {
  // Utiliser les valeurs précédentes : gain de performance
  console.log('Utilisation du cache :', cache.result);
} else {
  // Effectuer les calculs complets
  console.log('Pas de cache valide, calcul nécessaire');
}
```

## 🎯 Avantages de cette approche

|Avantage|Détail|
|--------|------|
|**Aucune migration schema**|Utilise `projectContextJson` Json? déjà en place|
|**Backward compatible**|Ancien projets reçoivent cache par défaut vide|
|**Persistance automatique**|Stocké en BDD via API existante|
|**Temps de vie (TTL)**|Évite les calculs obsolètes via `ttlSeconds`|
|**Format JSON flexible**|Peut évoluer sans contrainte Prisma|
|**Module 2 réutilisable**|Lecture simple via API GET|

## ⚠️ Limitations

|Limitation|Contournement|
|----------|------------|
|**Pas de requêtes optimisées**|SQL/NoSQL optimisés non disponibles|
|**Pas de indexation**|Recherche séquentielle dans JSON|
|**Pas de validation schema stricte**|Risque de JSON mal formé|
|**Pas de contrôle de version**|Peut être ajouté plus tard|

## 📅 Planning estimé

|Tâche|Temps|
|------|-----|
|Modifier API GET/POST|court (15 min)|
|Mise à jour composant CdcValidationChecklist|court (20 min)|
|Modifications API pcb/requirements/validate|court (15 min)|
|Tests et validation|moyen (30 min)|
|**Total**|**~1h15**|

## ✅ Checklist de validation

- [ ] GET `/api/cdc/validation-state/:projectId` retourne `calculationCache` (même s'il est vide/null)
- [ ] POST `/api/cdc/validation-state/:projectId` accepte `calculationCache` dans le body
- [ ] Module 2 peut lire le cache via GET avant calcul
- [ ] Cache marqué "stale" après TTL expiré
- [ ] Nouveau calcul met à jour `lastCalculated` et `result`
- [ ] Projets existants (sans `calculationCache`) fonctionnent en mode "pas de cache"

## 🔄 Intégration avec Innovation 1 & 3

```
Innovation 1 (Contexte Partagé)     Innovation 2 (Cache Calc)     Innovation 3 (Negociation M1-M2)
│                                                                 │
│   projectContextJson               │                       │
│   └─ refusedAlternatives          │   └─ calculationCache   │   └─ conflicts, suggestions
│   └─ validatedWithReserves       │   └─ lastCalculated     │   └─ negotiationRequired
│   └─ optimizationsRefused         │   └─ parameters         │   └─ compatible/blocked
│   └─ attentionPoints               │   └─ result             │   └─ CdcGateActions
│                                                                 │
│   ──────────────────────────────│──────────────────────│──────────────────────
│                                                                 │
Module 1                          Module 2 (avec cache)          Module 1↔Module 2
```

---

## 🚀 Prochaines étapes

1. **Modifier l'API `/api/cdc/validation-state/route.ts`** pour gérer `calculationCache`
2. **Mettre à jour `CdcValidationChecklist.tsx`** pour afficher/mettre à jour le cache
3. **Modifier `/api/pcb/requirements/validate/route.ts`** pour lire/utiliser le cache
4. **Tester sur cas LED 5V** : vérifier que le cache est lu, utilisé ou recalculé
5. **Valider le backward compatibility** : projets existants sans cache

**Prêt à commencer ?** Je modifierai les fichiers un par un.