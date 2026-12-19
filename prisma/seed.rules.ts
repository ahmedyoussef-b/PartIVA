// Seed script for Rule d'art BDD
// Exécutez avec : npx prisma db seed
// ou: npm run db:seed

const categories = [
  {
    name: 'Calcul',
    description: 'Règles de calculs mathématiques électroniques',
  },
  {
    name: 'Compatibilité',
    description: 'Règles de cohérence Module 1 ↔ Module 2',
  },
  {
    name: 'Dimensionnement',
    description: 'Règles de dimensions PCB et composants',
  },
  {
    name: 'Bonnes Pratiques',
    description: 'Règles de conception et de placement PCB',
  },
] as const;

// Types pour les règles
type RuleInput = {
  name: string;
  description?: string;
  formula?: string;
  inputs?: Array<{ name: string; type: string }> | null;
  outputs?: Array<{ name: string; type: string }> | null;
  constraints?: string;
  source?: string;
  version?: number;
  status?: 'active' | 'deprecated' | 'testing';
};

// === RÈGLES C1 : CALCUL (6 règles) ===

const rulesC1: RuleInput[] = [
  {
    name: 'Fréquence NE555 astable',
    formula: 'f = 1.44/((R1+2*R2)*C)',
    inputs: [{ name: 'R1', type: 'number' }, { name: 'R2', type: 'number' }, { name: 'C', type: 'number' }],
    outputs: [{ name: 'f', type: 'number' }],
    constraints: 'R1 > 0, R2 > 0, C > 0',
    source: 'Datasheet NE555 timer',
    version: 1,
    status: 'active',
  },
  {
    name: 'Résistance de limitation LED',
    formula: 'R = (V_alim - V_LED)/I_LED',
    inputs: [{ name: 'V_alim', type: 'number' }, { name: 'V_LED', type: 'number' }, { name: 'I_LED', type: 'number' }],
    outputs: [{ name: 'R', type: 'number' }],
    constraints: 'V_alim > V_LED, R > 0',
    source: 'Règles électriques de base',
    version: 1,
    status: 'active',
  },
  {
    name: 'Période haute NE555',
    formula: 't_high = 0.693*(R1+R2)*C',
    inputs: [{ name: 'R1', type: 'number' }, { name: 'R2', type: 'number' }, { name: 'C', type: 'number' }],
    outputs: [{ name: 't_high', type: 'number' }],
    constraints: 'R1 > 0, R2 > 0, C > 0',
    source: 'Datasheet NE555 timer',
    version: 1,
    status: 'active',
  },
  {
    name: 'Période basse NE555',
    formula: 't_low = 0.693*R2*C',
    inputs: [{ name: 'R2', type: 'number' }, { name: 'C', type: 'number' }],
    outputs: [{ name: 't_low', type: 'number' }],
    constraints: 'R2 > 0, C > 0',
    source: 'Datasheet NE555 timer',
    version: 1,
    status: 'active',
  },
  {
    name: 'Puissance dissipée',
    formula: 'P = V*I ou P = I^2*R',
    inputs: [{ name: 'V', type: 'number' }, { name: 'I', type: 'number' }, { name: 'R', type: 'number' }],
    outputs: [{ name: 'P', type: 'number' }],
    constraints: 'P >= 0',
    source: 'Règles électriques générales',
    version: 1,
    status: 'active',
  },
  {
    name: 'Facteur de duty cycle',
    formula: 'D = t_high / (t_high + t_low)',
    inputs: [{ name: 't_high', type: 'number' }, { name: 't_low', type: 'number' }],
    outputs: [{ name: 'D', type: 'number' }],
    constraints: '0 <= D <= 1',
    source: 'Calcul dérivé',
    version: 1,
    status: 'active',
  },
];

// === RÈGLES C2 : COMPATIBILITÉ (7 règles) ===

const rulesC2: RuleInput[] = [
  {
    name: 'Compatibilité tension/composant',
    formula: 'Module1_voltage !== SPEC1_voltage → conflit',
    inputs: [{ name: 'module1_voltage', type: 'number' }, { name: 'spec1_voltage', type: 'number' }],
    outputs: [{ name: 'conflict', type: 'boolean' }],
    constraints: 'module1_voltage !== spec1_voltage',
    source: 'Règles Module 1/Module 2',
    version: 1,
    status: 'active',
  },
  {
    name: 'Compatibilité consommation',
    formula: 'Si Module1_max mA < SPEC1_req mA → conflit',
    inputs: [{ name: 'module1_max_mA', type: 'number' }, { name: 'spec1_req_mA', type: 'number' }],
    outputs: [{ name: 'conflict', type: 'boolean' }],
    constraints: 'spec1_req_mA > module1_max_mA',
    source: 'Règles Module 1/Module 2',
    version: 1,
    status: 'active',
  },
  {
    name: 'Alternative refusée',
    formula: 'Si alternative ∈ refusedAlternatives → non recommandé',
    inputs: [{ name: 'alternative', type: 'string' }, { name: 'refusedAlternatives', type: 'string[]' }],
    outputs: [{ name: 'recommended', type: 'boolean' }],
    constraints: 'alternative ∈ refusedAlternatives',
    source: 'projectContextJson.refusedAlternatives',
    version: 1,
    status: 'active',
  },
  {
    name: 'CMS sur PCB traversant',
    formula: 'PCB_traversant ∧ composant_CMS → incohérence',
    inputs: [{ name: 'pcb_type', type: 'string' }, { name: 'component_type', type: 'string' }],
    outputs: [{ name: 'incompatible', type: 'boolean' }],
    constraints: 'pcb_type = "traversant" ∧ component_type = "CMS"',
    source: 'Règles conception PCB',
    version: 1,
    status: 'active',
  },
  {
    name: 'LED 5mm besoin 5V minimum',
    formula: 'Si LED_5mm ∧ V_alim = 3.3V → incohérence',
    inputs: [{ name: 'led_type', type: 'string' }, { name: 'V_alim', type: 'number' }],
    outputs: [{ name: 'incompatibility', type: 'boolean' }],
    constraints: 'led_type = "5mm" ∧ V_alim < 5',
    source: 'Règles composants standards',
    version: 1,
    status: 'active',
  },
  {
    name: 'Tension LED blanche',
    formula: 'Si LED_blanche ∧ V_alim < 9V → conflit',
    inputs: [{ name: 'led_type', type: 'string' }, { name: 'V_alim', type: 'number' }],
    outputs: [{ name: 'incompatibility', type: 'boolean' }],
    constraints: 'led_type = "blanche" ∧ V_alim < 9',
    source: 'Datasheet LED',
    version: 1,
    status: 'active',
  },
  {
    name: 'Compatibilité GND',
    formula: 'Si pas de GND désigné → alerte',
    inputs: [{ name: 'gnd_designe', type: 'boolean' }, { name: 'pcb_type', type: 'string' }],
    outputs: [{ name: 'alerte', type: 'boolean' }],
    constraints: 'gnd_designe = false',
    source: 'Règles conception PCB',
    version: 1,
    status: 'active',
  },
];

// === RÈGLES C3 : DIMENSIONNEMENT (5 règles) ===

const rulesC3: RuleInput[] = [
  {
    name: 'Largeur piste minimale',
    formula: '>= 20 mils (0.5 mm) pour signaux standards',
    inputs: [{ name: 'trace_width', type: 'number' }],
    outputs: [{ name: 'width_compliant', type: 'boolean' }],
    constraints: 'trace_width >= 20 mils',
    source: 'Norme IPC-2221',
    version: 1,
    status: 'active',
  },
  {
    name: 'Espacement composant-condensateur',
    formula: '<= 5 mm (HF) / >= 2 mm (LF)',
    inputs: [{ name: 'component_to_capacitor_dist', type: 'number' }],
    outputs: [{ name: 'spacing_compliant', type: 'boolean' }],
    constraints: 'component_to_capacitor_dist <= 5 mm (HF)',
    source: 'Règles conception HF',
    version: 1,
    status: 'active',
  },
  {
    name: 'Dimensions pads CMS',
    formula: 'Selon type composant',
    inputs: [{ name: 'component_type', type: 'string' }, { name: 'pkg_size', type: 'string' }],
    outputs: [{ name: 'pad_width', type: 'number' }, { name: 'pad_length', type: 'number' }],
    constraints: 'Varies par composant',
    source: 'Datasheets composants',
    version: 1,
    status: 'active',
  },
  {
    name: 'Espacement DRC',
    formula: 'Espace signal-signal >= 6 mils par défaut',
    inputs: [{ name: 'net_to_net_dist', type: 'number' }],
    outputs: [{ name: 'drc_compliant', type: 'boolean' }],
    constraints: 'net_to_net_dist >= 6 mils',
    source: 'Logiciels EDA',
    version: 1,
    status: 'active',
  },
  {
    name: 'Taille via',
    formula: 'Forage >= 20 mils, Pad >= 25 mils pour 2 couches',
    inputs: [{ name: 'layer_count', type: 'number' }, { name: 'net_type', type: 'string' }],
    outputs: [{ name: 'via_size', type: 'number' }],
    constraints: 'Via de courant → augmenter de 30%',
    source: 'Normes fabricant',
    version: 1,
    status: 'active',
  },
];

// === RÈGLES C4 : BONNES PRATIQUES (10 règles) ===

const rulesC4: RuleInput[] = [
  {
    name: 'Placement par blocs fonctionnels',
    formula: 'Regrouper par fonction : analogique, numérique, puissance, HF',
    inputs: [{ name: 'bloc_type', type: 'string' }, { name: 'position_x', type: 'number' }, { name: 'position_y', type: 'number' }],
    outputs: [{ name: 'bloc_organise', type: 'boolean' }],
    constraints: 'Regroupement par fonction',
    source: 'Règles conception système',
    version: 1,
    status: 'active',
  },
  {
    name: 'Éviter angles droit pistes',
    formula: 'Angle de piste <= 45° (préféré) ou <= 90° (acceptable)',
    inputs: [{ name: 'angle_piste', type: 'number' }],
    outputs: [{ name: 'angle_compliant', type: 'boolean' }],
    constraints: 'angle <= 45° ou <= 90°',
    source: 'Règles conception PCB',
    version: 1,
    status: 'active',
  },
  {
    name: 'Découplage proche composant',
    formula: 'Condensateur de découplage <= 1 mm du composant',
    inputs: [{ name: 'comp_id', type: 'string' }, { name: 'dist_comp_to_cap', type: 'number' }],
    outputs: [{ name: 'decouplage_compliant', type: 'boolean' }],
    constraints: 'dist_comp_to_cap <= 1 mm',
    source: 'Règles conception HF',
    version: 1,
    status: 'active',
  },
  {
    name: 'Ségrégation de tensions',
    formula: 'Marge >= 0.5 mm par 100 V entre domaines haute/ basse tension',
    inputs: [{ name: 'tension_haut', type: 'number' }, { name: 'tension_bas', type: 'number' }],
    outputs: [{ name: 'separation_ok', type: 'boolean' }],
    constraints: 'tension_haut > tension_bas + marge',
    source: 'Règles conception puissance',
    version: 1,
    status: 'active',
  },
  {
    name: 'Marge de séparation tensions',
    formula: 'Marge >= 0.5 mm par tranche de 100 V entre domaines haute/ basse tension',
    inputs: [{ name: 'tension_marge', type: 'number' }],
    outputs: [{ name: 'marge_ok', type: 'boolean' }],
    constraints: 'tension_marge >= 0.5 mm',
    source: 'Règles conception puissance',
    version: 1,
    status: 'active',
  },
  {
    name: 'Points de test',
    formula: 'Ajouter TP par net critique ; diamètre >= 0.5 mm ; espacement >= 2 mm',
    inputs: [{ name: 'net_critique', type: 'string' }, { name: 'has_test_point', type: 'boolean' }],
    outputs: [{ name: 'test_points_present', type: 'boolean' }],
    constraints: 'has_test_point = true',
    source: 'Règles test et validation',
    version: 1,
    status: 'active',
  },
  {
    name: 'Continuité de GND',
    formula: 'GND plane continue',
    inputs: [{ name: 'gnd_plan', type: 'boolean' }, { name: 'via_count', type: 'number' }],
    outputs: [{ name: 'gnd_continu', type: 'boolean' }],
    constraints: 'gnd_plan = true',
    source: 'Règles conception analogique',
    version: 1,
    status: 'active',
  },
  {
    name: 'Placement composants critiques',
    formula: 'Composants critiques à portée main opératrice',
    inputs: [{ name: 'comp_id', type: 'string' }, { name: 'accessibility', type: 'number' }],
    outputs: [{ name: 'accessibility_ok', type: 'boolean' }],
    constraints: 'accessibility <= 200 mm',
    source: 'Règles conception ergonomique',
    version: 1,
    status: 'active',
  },
  {
    name: 'Longueur pistes d\'alimentation',
    formula: 'Longueur pistes d\'alimentation <= 200 mm pour minimiser résistance',
    inputs: [{ name: 'track_length', type: 'number' }],
    outputs: [{ name: 'length_compliant', type: 'boolean' }],
    constraints: 'track_length <= 200 mm',
    source: 'Règles conception alimentation',
    version: 1,
    status: 'active',
  },
];

// === Regroupement de toutes les règles ===

const allRules = [...rulesC1, ...rulesC2, ...rulesC3, ...rulesC4];

// === Fonction de seed ===

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- prisma seed script uses dynamic client delegate
export default async function seedPrisma(db: any) {
  // 1. Créer les catégories
  for (const category of categories) {
    await db.ruleCategory.create({
      data: {
        name: category.name,
        description: category.description,
      },
    });
  }

  // 2. Récupérer les IDs des catégories
  const categoryMap: Record<string, { id: string }> = {};
  for (const category of categories) {
    const cat = await db.ruleCategory.findUnique({
      where: { name: category.name },
    });
    categoryMap[category.name] = cat.id;
  }

  // 3. Insérer toutes les règles
  for (const rule of allRules) {
    // Trouver la catégorie par nom (première mot du nom de règle comme simplification)
    const firstWord = rule.name.split(' ')[0] ?? '';
    const catName = Object.keys(categoryMap).find(key => key.toLowerCase().includes(firstWord.toLowerCase())) || 'Calcul';

    await db.rule.create({
      data: {
        name: rule.name,
        description: rule.description,
        formula: rule.formula,
        inputs: rule.inputs,
        outputs: rule.outputs,
        constraints: rule.constraints,
        source: rule.source,
        version: rule.version ?? 1,
        status: rule.status ?? 'active',
        category: {
          connect: { id: categoryMap[catName] },
        },
      },
    });
  }

  // 4. (Optionnel) Créer quelques RuleApplication et RuleValidation exemples
  // ... (omis pour la brièveté)

  console.log('✅ Seed des 28 règles terminé!');
}