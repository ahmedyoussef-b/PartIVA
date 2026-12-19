// Module de calcul pour flèches LED basées sur NE555 timer
// Fournit des calculs précis basés sur les formules standard 555 timer
// Supporte la traçabilité et la complétude pour l'Innovation 2 (Option B)

const uuidv4 = () => crypto.randomUUID();

// Types pour la traçabilité des calculs
export interface CalculationMetadata {
  /** Identifiant unique du calcul */
  calculationId: string;
  /** Identifiant du projet PCB */
  projectId: string;
  /** Paramètres d'entrée du calcul */
  params: {
    targetFrequency: number;
    supplyVoltage: number;
    ledType: string;
    ledCurrentMilliAmps?: number;
    ledForwardVoltage?: number;
  };
  /** Horodatage du calcul */
  timestamp: string;
  /** Version du calculateur utilisé */
  calculatorVersion: string;
  /** Statut de validité */
  validityStatus: 'valid' | 'stale' | 'invalid';
}

/** Interface des résultats de calcul 555 timer astable */
export interface LedFlasherCalculs {
  /** Résistance R1 en Ω */
  r1: number;
  /** Résistance R2 en Ω */
  r2: number;
  /** Capacité C en Farads */
  capacitance: number;
  /** Résistance de la LED en Ω */
  ledResistance: number;
  /** Fréquence calculée en Hz */
  frequency: number;
  /** Période haute en secondes */
  periodHigh: number;
  /** Période basse en secondes */
  periodLow: number;
  /** Période totale en secondes */
  periodTotal: number;
  /** Erreur de fréquence par rapport à la cible en % */
  frequencyErrorPercent: number;
  /** Métadonnées de traçabilité (optionnel, ajouté par l'API) */
  metadata?: CalculationMetadata;
}

/** Paramètres d'entrée pour le calcul */
export interface LedFlasherParams {
  /** Fréquence cible en Hz */
  targetFrequency: number;
  /** Tension d'alimentation en V */
  supplyVoltage: number;
  /** Type de LED (détermine la tension directe) */
  ledType: 'standard-5mm' | 'high-brightness' | 'ultra-bright' | 'infrared' | 'custom';
  /** Tension directe de la LED en V (pour custom) */
  ledForwardVoltage?: number;
  /** Courant LED désiré en mA */
  ledCurrentMilliAmps?: number;
}

/** Valeurs par défaut pour différents types de LED */
const ledDefaults = {
  'standard-5mm': { forwardVoltage: 2.0, defaultCurrentMilliAmps: 20 },
  'high-brightness': { forwardVoltage: 3.0, defaultCurrentMilliAmps: 20 },
  'ultra-bright': { forwardVoltage: 3.2, defaultCurrentMilliAmps: 25 },
  'infrared': { forwardVoltage: 1.7, defaultCurrentMilliAmps: 15 },
};

/** Calcule les valeurs R1, R2, C pour un flasher LED 555 timer */
export function calculateLedFlasher(params: LedFlasherParams): LedFlasherCalculs {
  const { targetFrequency, supplyVoltage, ledType, ledForwardVoltage, ledCurrentMilliAmps } = params;

  // Paramètres LED
  const ledInfo =
    ledType === 'custom' ? ledDefaults['standard-5mm'] : ledDefaults[ledType];
  const vLed = ledForwardVoltage ?? ledInfo.forwardVoltage;
  const iLed = (ledCurrentMilliAmps ?? ledInfo.defaultCurrentMilliAmps) / 1000; // en A

  // 1. Calculer la résistance de la LED
  const ledResistance = (supplyVoltage - vLed) / iLed;

  // 2. Déterminer R1 et R2 basés sur la formule de fréquence
  // f = 1.44 / ((R1 + 2×R2) × C)
  // Convention : R1 = R2 pour simplicité
  // Avec R1 = R2 = R : f = 1.44 / (3R × C) = 0.48 / (R × C)

  // Essayer C = 10µF (valeur standard courante pour clignotants)
  const C = 10e-6; // 10µF en Farads

  // Calculer R tel que f = 1.44 / ((R + 2R) × C) = 1.44 / (3R × C)
  // Donc R = 1.44 / (3 × f × C)
  const R = 1.44 / (3 * targetFrequency * C);

  // Arrondir à la valeur standard la plus proche
  const rStandard = arrondirResistanceStandard(R);

  // R1 = R2 = résistance arrondie
  const r1 = rStandard;
  const r2 = rStandard;

  // Fréquence réelle calculée
  const frequencyCalculated = 1.44 / ((r1 + 2 * r2) * C);

  // Erreur de fréquence
  const frequencyErrorPercent = Math.abs((frequencyCalculated - targetFrequency) / targetFrequency) * 100;

  // Périodes
  const periodHigh = 0.693 * (r1 + r2) * C;
  const periodLow = 0.693 * r2 * C;
  const periodTotal = periodHigh + periodLow;

  return {
    r1,
    r2,
    capacitance: C,
    ledResistance: Math.round(ledResistance),
    frequency: Math.round(frequencyCalculated * 100) / 100, // 2 décimales
    periodHigh: Math.round(periodHigh * 1000000) / 1000, // en μs, 1 décimale
    periodLow: Math.round(periodLow * 1000000) / 1000, // en μs, 1 décimale
    periodTotal: Math.round(periodTotal * 1000000) / 1000, // en μs, 1 décimale
    frequencyErrorPercent: Math.round(frequencyErrorPercent * 100) / 100, // 2 décimales
    // Ajout métadonnées de traçabilité (vide par défaut, rempli par l'API)
    metadata: {
      calculationId: uuidv4(),
      projectId: '',
      params: { ...params },
      timestamp: new Date().toISOString(),
      calculatorVersion: '1.0.0',
      validityStatus: 'valid',
    },
  };
}

/** Génère les métadonnées de traçabilité pour un calcul */
export function genererMetadonneesCalcul(
  projectId: string,
  params: LedFlasherParams
): CalculationMetadata {
  return {
    calculationId: uuidv4(),
    projectId,
    params,
    timestamp: new Date().toISOString(),
    calculatorVersion: '1.0.0',
    validityStatus: 'valid',
  };
}

/** Arrondit une résistance à la valeur standard EIA la plus proche */
function arrondirResistanceStandard(valeur: number): number {
  // Échelles de valeurs standard EIA (simplifié)
  const standards = [
    10, 15, 22, 33, 47, 68, 100,
    150, 220, 330, 470, 680, 1000,
    1500, 2200, 3300, 4700, 6800, 10000
  ];

  const firstStandard = standards[0] ?? 10;
  let meilleureValeur = firstStandard;
  let erreurMinimale = Math.abs(valeur - firstStandard);

  standards.forEach(std => {
    const erreur = Math.abs(valeur - std);
    if (erreur < erreurMinimale) {
      erreurMinimale = erreur;
      meilleureValeur = std;
    }
  });

  return meilleureValeur;
}

/** Génère un jeu complet de valeurs pour le cas LED 5V 1Hz */
export function genererJeuValeursLed5V(): LedFlasherCalculs {
  const result = calculateLedFlasher({
    targetFrequency: 1,
    supplyVoltage: 5,
    ledType: 'standard-5mm',
    ledCurrentMilliAmps: 20,
  });

  // Attacher les métadonnées de traçabilité
  result.metadata = genererMetadonneesCalcul('led-5v-test', {
    targetFrequency: 1,
    supplyVoltage: 5,
    ledType: 'standard-5mm',
    ledCurrentMilliAmps: 20,
  });

  return result;
}

/** Vérifie si des valeurs données produisent une fréquence acceptable */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- keep for manual/debug use
function _verifierFrequence(target: number, calculé: number, margePourcentage: number = 5): boolean {
  const ecart = Math.abs(target - calculé) / target * 100;
  return ecart <= margePourcentage;
}

/** Exemples de jeux de valeurs pour différents cas */
export const exemplesCalculs = {
  'led-5v-1hz': genererJeuValeursLed5V(),
  'led-5v-2hz': calculateLedFlasher({
    targetFrequency: 2,
    supplyVoltage: 5,
    ledType: 'standard-5mm',
  }),
  'led-3v3-1hz': calculateLedFlasher({
    targetFrequency: 1,
    supplyVoltage: 3.3,
    ledType: 'standard-5mm',
  }),
  'led-9v-1hz': calculateLedFlasher({
    targetFrequency: 1,
    supplyVoltage: 9,
    ledType: 'standard-5mm',
  }),
};