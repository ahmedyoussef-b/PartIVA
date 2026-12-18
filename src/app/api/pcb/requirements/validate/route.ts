import { NextResponse } from 'next/server';
import { pcbLog } from '@/lib/pcb/log';
import { requireAdmin } from '@/lib/auth-admin';
import { prisma } from '@/lib/prisma';
import { cdcCategoryLabel, evaluateCdcCompleteness } from '@/lib/pcb/cdc-gate';
import {
  calculateLedFlasher,
  type LedFlasherCalculs,
  type LedFlasherParams,
} from '@/lib/pcb/calculator/led-flasher';
import {
  getCdcValidationState,
  verifyM1M2Compatibility,
  type CalculationCacheData,
} from '@/lib/pcb/cdc-validation-state';

export const runtime = 'nodejs';

/** Finalise le cahier des charges : statut validé uniquement si tout est confirmé.
 *  INTÉGRATION Innovation 2 (Option B) : cache de calcul via projectContextJson.
 *  INTÉGRATION Innovation 3 : vérifie la compatibilité Module 1 ↔ Module 2 avant finalisation.
 *  INTÉGRATION Innovation 1 : traçabilité via projectContextJson.sources. */
export async function POST(req: Request) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const projectId = typeof body.projectId === 'string' ? body.projectId.trim() : '';
  if (!projectId) return NextResponse.json({ error: 'projectId requis' }, { status: 400 });
  const t0 = Date.now();
  pcbLog('M2','VALIDATE',{event:'validation.start',projectId,status:'start'});

  const project = await prisma.pcbProject.findUnique({
    where: { id: projectId },
    select: {
      id: true,
      status: true,
      requirements: { select: { category: true, key: true, value: true, status: true } },
    },
  });
  if (!project) return NextResponse.json({ error: 'Projet introuvable' }, { status: 404 });

  if (project.status === 'requirements_validated') {
    return NextResponse.json({ ok: true, status: project.status, alreadyValidated: true });
  }

  // === Innovation 1 & 2 : Récupération du contexte partagé (cache + sources) ===
  let calculationCache: CalculationCacheData | null = null;
  let cacheIsValid = false;
  let sources: Record<string, string> = {};

  try {
    const state = await getCdcValidationState(projectId);
    const storedCache = state.calculationCache;
    sources = state.sources || {};

    if (storedCache) {
      const ttl = storedCache.ttlSeconds || 3600;
      const lastCalculated = storedCache.lastCalculated
        ? new Date(storedCache.lastCalculated)
        : null;
      const now = new Date();

      if (lastCalculated && ttl > 0) {
        const diffSeconds = (now.getTime() - lastCalculated.getTime()) / 1000;
        if (diffSeconds < ttl) {
          calculationCache = storedCache;
          cacheIsValid = true;
        }
      } else if (!lastCalculated && Object.keys(storedCache.parameters || {}).length > 0) {
        calculationCache = storedCache;
        cacheIsValid = true;
      }
    }
  } catch (err) {
    console.error('[API:PCB:Validate] Erreur récupération contexte CDC:', err);
  }

  // === Innovation 3 : Vérification de compatibilité Module 1 ↔ Module 2 ===
  try {
    const verifyData = await verifyM1M2Compatibility(
      projectId,
      body.spec1Requirements,
      body.options,
    );

    if (verifyData && verifyData.negotiationRequired && verifyData.negotiationStatus === 'pending') {
      return NextResponse.json(
        {
          error: 'NEGOTIATION_REQUIRED',
          compatible: false,
          conflicts: verifyData.conflicts,
          suggestions: verifyData.suggestions,
          negotiationRequired: true,
          negotiationStatus: 'pending',
          projectContextSummary: verifyData.projectContextSummary,
        },
        { status: 422 },
      );
    }
  } catch (err) {
    console.error('[API:PCB:Validate] Exception vérification M1-M2:', err);
  }

  // === Innovation 2 (Option B) : Utiliser ou calculer le cache (capacité en Farads) ===
  let newCalculation: LedFlasherCalculs | null = null;

  if (
    !cacheIsValid ||
    calculationCache?.r1 === undefined ||
    calculationCache?.r2 === undefined ||
    calculationCache?.capacitance === undefined ||
    calculationCache?.frequency === undefined
  ) {
    cacheIsValid = false;
    const params: LedFlasherParams = {
      targetFrequency: 1,
      supplyVoltage: 5,
      ledType: 'standard-5mm',
      ledCurrentMilliAmps: 20,
    };

    newCalculation = calculateLedFlasher(params);
    console.info('[API:PCB:Validate] Nouveau calcul de cache généré', {
      frequency: newCalculation.frequency,
      r1: newCalculation.r1,
      r2: newCalculation.r2,
      capacitance: newCalculation.capacitance,
    });
  } else {
    newCalculation = {
      r1: calculationCache.r1,
      r2: calculationCache.r2,
      capacitance: calculationCache.capacitance,
      ledResistance: calculationCache.ledResistance ?? 220,
      frequency: calculationCache.frequency,
      periodHigh: calculationCache.periodHigh ?? 0,
      periodLow: calculationCache.periodLow ?? 0,
      periodTotal: calculationCache.periodTotal ?? 0,
      frequencyErrorPercent: calculationCache.frequencyErrorPercent ?? 0,
    };
  }

  // === Innovation 1 : Vérifier la complétude des sources ===
  const spec1Calculations = newCalculation;
  const spec1Complete = Boolean(
    spec1Calculations &&
      spec1Calculations.r1 !== undefined &&
      spec1Calculations.r2 !== undefined &&
      spec1Calculations.capacitance !== undefined &&
      spec1Calculations.ledResistance !== undefined,
  );

  const manqueDeSources: string[] = [];
  if (spec1Calculations) {
    const composantsAttendus = ['NE555', 'RES_47k', 'C_10uF', 'LED_5mm'];
    composantsAttendus.forEach((comp) => {
      if (!sources[comp]) {
        manqueDeSources.push(`Composant ${comp} : pas de source citée`);
      }
    });
  }

  // === Validation CDC classique ===
  const completeness = evaluateCdcCompleteness(project.requirements);
  if (!completeness.ready) {
    return NextResponse.json(
      {
        error: 'CDC_INCOMPLETE',
        message: `Cahier des charges incomplet : ${completeness.missing.map(cdcCategoryLabel).join(', ')}.`,
        missing: completeness.missing,
      },
      { status: 422 },
    );
  }

  await prisma.pcbProject.update({
    where: { id: projectId },
    data: { status: 'requirements_validated' },
  });
  console.info('[PCB:CDC] Validation finale', {
    projectId,
    cacheUsed: cacheIsValid,
    spec1Complete,
    manqueDeSources,
  });

  pcbLog('M2','VALIDATE',{event:'validation.result',projectId,status:'ok',durationMs:Date.now()-t0,details:{cacheUsed:cacheIsValid,spec1Complete,manqueDeSources}});
  return NextResponse.json({
    ok: true,
    status: 'requirements_validated',
    validatedAt: new Date().toISOString(),
    cacheInfo: {
      used: cacheIsValid,
      lastCalculated: calculationCache?.lastCalculated || null,
      formula: calculationCache?.formula || null,
    },
    spec1Calculations: spec1Calculations
      ? {
          r1: spec1Calculations.r1,
          r2: spec1Calculations.r2,
          capacitance: spec1Calculations.capacitance * 1e6, // Capacité convertie de Farads en µF
          ledResistance: spec1Calculations.ledResistance,
          frequency: spec1Calculations.frequency,
          frequencyErrorPercent: spec1Calculations.frequencyErrorPercent,
        }
      : undefined,
    spec1Complete,
    manqueDeSources,
  });
}
