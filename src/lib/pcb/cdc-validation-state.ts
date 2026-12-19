import { prisma } from '@/lib/prisma';

export interface CdcConflict {
  type:
    | 'voltage_mismatch'
    | 'component_incompatible'
    | 'consumption_conflict'
    | 'optimization_refused'
    | 'attention_point';
  description: string;
  severity: 'critical' | 'warning' | 'info';
  module1Decision: string;
  spec1Requirement: string;
}

export interface CdcSuggestion {
  id: string;
  title: string;
  description: string;
  action: 'modify_spec1' | 'modify_context' | 'accept_risk' | 'consult_module1';
  priority: 'high' | 'medium' | 'low';
}

export interface ProjectContextSummary {
  refusedAlternativesCount?: number;
  refusedAlternatives?: unknown[];
  validatedWithReservesCount?: number;
  optimizationsRefusedCount?: number;
  attentionPointsCount?: number;
  attentionPoints?: unknown[];
}

export interface CalculationCacheData {
  lastCalculated: string | null;
  ttlSeconds: number;
  formula: string | null;
  parameters: Record<string, unknown>;
  result: Record<string, unknown>;
  r1?: number;
  r2?: number;
  capacitance?: number;
  ledResistance?: number;
  frequency?: number;
  periodHigh?: number;
  periodLow?: number;
  periodTotal?: number;
  frequencyErrorPercent?: number;
}

const DEFAULT_CRITERIA_IDS = [
  'critere_1',
  'critere_2',
  'critere_3',
  'critere_4',
  'critere_5',
] as const;

const DEFAULT_CALCULATION_CACHE: CalculationCacheData = {
  lastCalculated: null,
  ttlSeconds: 3600,
  formula: null,
  parameters: {},
  result: {},
};

export async function getCdcValidationState(projectId: string) {
  const checkpoint = await prisma.pcbCheckpoint.findFirst({
    where: { projectId },
    select: {
      cdcVersion: true,
      criteresValides: true,
      commentaires: true,
    },
  });

  const cdcDocument = await prisma.cDCDocument.findFirst({
    where: { projectId },
    select: {
      id: true,
      version: true,
      statut: true,
      texte: true,
      dateValidation: true,
      utilisateurValidation: true,
      sourceCitations: true,
      projectContextJson: true,
    },
  });

  const selections = cdcDocument?.id
    ? await prisma.cDCSelection.findMany({
        where: { cdcDocumentId: cdcDocument.id },
        select: {
          criterionId: true,
          optionSelectionnee: true,
          justification: true,
          dateSelection: true,
        },
      })
    : [];

  const criteriaState: Record<string, { verdict: 'vert' | 'rouge'; detail: string }> = {};

  if (Array.isArray(checkpoint?.criteresValides)) {
    for (const item of checkpoint.criteresValides as Array<{
      criterionId?: string;
      verdict?: 'vert' | 'rouge';
      detail?: string;
    }>) {
      if (item?.criterionId && item.verdict) {
        criteriaState[item.criterionId] = {
          verdict: item.verdict,
          detail: item.detail || '',
        };
      }
    }
  }

  for (const id of DEFAULT_CRITERIA_IDS) {
    if (!criteriaState[id]) {
      criteriaState[id] = { verdict: 'rouge', detail: 'Non encore vérifié' };
    }
  }

  const projectContextJson = (cdcDocument?.projectContextJson ?? null) as {
    calculationCache?: CalculationCacheData;
    sources?: Record<string, string>;
  } | null;

  const calculationCache: CalculationCacheData =
    projectContextJson?.calculationCache ?? DEFAULT_CALCULATION_CACHE;
  const sources: Record<string, string> = projectContextJson?.sources ?? {};

  return {
    ok: true as const,
    projectId,
    cdcVersion: checkpoint?.cdcVersion || 1,
    criteria: criteriaState,
    cdcDocument: cdcDocument
      ? {
          version: cdcDocument.version,
          statut: cdcDocument.statut,
          texte:
            (cdcDocument.texte?.substring(0, 200) ?? '') +
            ((cdcDocument.texte?.length ?? 0) > 200 ? '...' : ''),
          dateValidation: cdcDocument.dateValidation,
          utilisateurValidation: cdcDocument.utilisateurValidation,
          projectContextJson: cdcDocument.projectContextJson,
        }
      : null,
    selections: selections.map((s) => ({
      criterionId: s.criterionId,
      optionSelectionnee: s.optionSelectionnee,
      justification: s.justification,
    })),
    calculationCache,
    sources,
  };
}

export async function verifyM1M2Compatibility(
  projectId: string,
  spec1Requirements: unknown = {},
  options: unknown = {},
) {
  const cdcDocument = await prisma.cDCDocument.findFirst({
    where: { projectId },
    select: {
      projectContextJson: true,
      texte: true,
      version: true,
    },
  });

  // Pas de CDCDocument: on vérifie quand même avec contexte vide (CDC1/M2 legacy).
  const projectContext = (cdcDocument?.projectContextJson || {}) as Record<string, unknown>;
  const cdcDocumentVersion = cdcDocument?.version ?? null;
  const conflicts = identifyConflicts(projectContext, spec1Requirements, options);
  const suggestions = generateSuggestions(conflicts);
  const negotiationRequired = conflicts.length > 0;

  return {
    ok: true as const,
    projectId,
    compatible: conflicts.length === 0,
    negotiationRequired,
    negotiationStatus: (negotiationRequired ? 'pending' : 'resolved') as 'pending' | 'resolved',
    conflicts,
    suggestions,
    cdcDocumentVersion,
    projectContextSummary: summarizeProjectContext(projectContext),
  };
}

export async function updateCdcValidationState(params: {
  projectId: string;
  criteria: Record<string, { verdict: 'vert' | 'rouge'; detail: string }>;
  commentaires?: string;
  projectContextJson?: unknown;
}) {
  const { projectId, criteria, commentaires, projectContextJson } = params;

  const existingCheckpoint = await prisma.pcbCheckpoint.findFirst({
    where: { projectId, label: 'cdc-validation' },
    select: { id: true },
  });

  if (existingCheckpoint) {
    await prisma.pcbCheckpoint.update({
      where: { id: existingCheckpoint.id },
      data: {
        criteresValides: criteria as never,
        commentaires,
      },
    });
  } else {
    await prisma.pcbCheckpoint.create({
      data: {
        projectId,
        label: 'cdc-validation',
        snapshot: {},
        cdcVersion: 1,
        criteresValides: criteria as never,
        commentaires,
      },
    });
  }

  const allGreen = Object.values(criteria).every((c) => c.verdict === 'vert');

  let updatedProjectContextJson = projectContextJson as
    | { calculationCache?: Record<string, unknown>; sources?: Record<string, unknown> }
    | undefined;
  if (updatedProjectContextJson && updatedProjectContextJson.calculationCache) {
    updatedProjectContextJson = {
      ...updatedProjectContextJson,
      calculationCache: {
        ...updatedProjectContextJson.calculationCache,
        lastCalculated: new Date().toISOString(),
      },
    };
  }

  const contextValue = (updatedProjectContextJson ?? projectContextJson) as never;

  await prisma.cDCDocument.upsert({
    where: { projectId },
    update: {
      statut: allGreen ? 'VALIDE' : 'EN_REVISION',
      dateValidation: allGreen ? new Date() : null,
      utilisateurValidation: allGreen ? 'admin' : null,
      projectContextJson: contextValue,
    },
    create: {
      projectId,
      version: 1,
      statut: allGreen ? 'VALIDE' : 'EN_REVISION',
      texte: '',
      dateValidation: allGreen ? new Date() : null,
      utilisateurValidation: allGreen ? 'admin' : null,
      projectContextJson: contextValue,
    },
  });

  return {
    ok: true as const,
    projectId,
    allGreen,
    message: allGreen
      ? 'CDC2 validé avec succès - statut mis à jour en VALIDE'
      : 'Des critères doivent encore être validés',
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function identifyConflicts(projectContext: any, spec1Requirements: any, _options?: any): CdcConflict[] {
  void _options;
  const conflicts: CdcConflict[] = [];

  const refusedAlternatives = projectContext?.refusedAlternatives || [];
  const attentionPoints = projectContext?.attentionPoints || [];

  if (spec1Requirements?.voltage && projectContext?.voltageDecision) {
    const module1Voltage = projectContext.voltageDecision.targetVoltage;
    const spec1Voltage = spec1Requirements.voltage;

    if (module1Voltage && module1Voltage !== spec1Voltage) {
      conflicts.push({
        type: 'voltage_mismatch',
        description: `Conflit de tension : Module 1 a décidé de ${module1Voltage}V, mais SPEC1 exige ${spec1Voltage}V`,
        severity: 'critical',
        module1Decision: `${module1Voltage}V decided`,
        spec1Requirement: `${spec1Voltage}V required`,
      });
    }
  }

  if (spec1Requirements?.component && projectContext?.componentDecision) {
    const module1Component = projectContext.componentDecision.selectedComponent;
    const spec1Component = spec1Requirements.component;

    if (module1Component && module1Component !== spec1Component) {
      conflicts.push({
        type: 'component_incompatible',
        description: `Conflit de composant : Module 1 a sélectionné ${module1Component}, mais SPEC1 nécessite ${spec1Component}`,
        severity: 'critical',
        module1Decision: `${module1Component} selected`,
        spec1Requirement: `${spec1Component} required`,
      });
    }
  }

  if (spec1Requirements?.maxConsumption && projectContext?.consumptionDecision) {
    const module1MaxConsumption = projectContext.consumptionDecision['max mA'];
    const spec1MaxConsumption = spec1Requirements.maxConsumption;

    if (module1MaxConsumption !== undefined && spec1MaxConsumption !== undefined) {
      if (spec1MaxConsumption > module1MaxConsumption) {
        conflicts.push({
          type: 'consumption_conflict',
          description: `Consommation SPIC dépassante : Module 1 a validé ${module1MaxConsumption}mA max, mais SPEC1 demande ${spec1MaxConsumption}mA`,
          severity: 'warning',
          module1Decision: `${module1MaxConsumption}mA max validated`,
          spec1Requirement: `${spec1MaxConsumption}mA required`,
        });
      }
    }
  }

  if (spec1Requirements?.alternative && refusedAlternatives.includes(spec1Requirements.alternative)) {
    conflicts.push({
      type: 'optimization_refused',
      description: `Alternative refusée par Module 1 : "${spec1Requirements.alternative}" figure dans refusedAlternatives`,
      severity: 'warning',
      module1Decision: `Refused: ${spec1Requirements.alternative}`,
      spec1Requirement: `Required: ${spec1Requirements.alternative}`,
    });
  }

  if (Array.isArray(attentionPoints) && attentionPoints.length > 0) {
    attentionPoints.forEach((point: string) => {
      const lowerPoint = point.toLowerCase();
      if (
        spec1Requirements?.description?.toLowerCase().includes(lowerPoint) ||
        spec1Requirements?.notes?.toLowerCase().includes(lowerPoint)
      ) {
        conflicts.push({
          type: 'attention_point',
          description: `Point d'attention Module 1 : ${point} - nécessite validation avant production SPEC1`,
          severity: 'warning',
          module1Decision: point,
          spec1Requirement: `SPEC1 requirement related to: ${point}`,
        });
      }
    });
  }

  return conflicts;
}

export function generateSuggestions(conflicts: CdcConflict[]): CdcSuggestion[] {
  const suggestions: CdcSuggestion[] = [];

  conflicts.forEach((conflict, index) => {
    switch (conflict.type) {
      case 'voltage_mismatch':
        suggestions.push({
          id: `sug-${index}-1`,
          title: 'Adapter la tension SPEC1',
          description: `Modifier la exigence de tension de ${conflict.spec1Requirement} pour correspondre à la décision Module 1 (${conflict.module1Decision}), ou demander une révision Module 1`,
          action: 'modify_spec1',
          priority: 'high',
        });
        suggestions.push({
          id: `sug-${index}-2`,
          title: 'Réviser la décision Module 1',
          description: `Si la tension ${conflict.spec1Requirement} est critique, consulter Module 1 pour valider un changement de décision`,
          action: 'consult_module1',
          priority: 'high',
        });
        break;

      case 'component_incompatible':
        suggestions.push({
          id: `sug-${index}-1`,
          title: 'Remplacer le composant',
          description: `Remplacer ${conflict.spec1Requirement} par ${conflict.module1Decision} qui a été validé par Module 1`,
          action: 'modify_spec1',
          priority: 'high',
        });
        break;

      case 'consumption_conflict':
        suggestions.push({
          id: `sug-${index}-1`,
          title: 'Réduire la consommation demandée',
          description: `SPEC1 demande ${conflict.spec1Requirement} mais Module 1 a validé ${conflict.module1Decision}. Réduire les exigences ou ajouter des composants d'efficiency`,
          action: 'modify_spec1',
          priority: 'high',
        });
        break;

      case 'optimization_refused':
        suggestions.push({
          id: `sug-${index}-1`,
          title: 'Utiliser une alternative acceptée',
          description: `SPEC1 requiert "${conflict.spec1Requirement}" mais a été refusée. Utiliser une alternative du refusedAlternatives list`,
          action: 'modify_spec1',
          priority: 'medium',
        });
        break;

      case 'attention_point':
        suggestions.push({
          id: `sug-${index}-1`,
          title: "Valider le point d'attention",
          description: `Point d'attention "${conflict.module1Decision}" nécessite validation avant de poursuivre SPEC1`,
          action: 'consult_module1',
          priority: 'medium',
        });
        break;
    }
  });

  if (conflicts.length > 0) {
    suggestions.push({
      id: 'sug-global-1',
      title: 'Bloquer la production SPEC1',
      description: `${conflicts.length} conflit(s) détecté(s). Production SPEC1 bloquée jusqu'à résolution de la négociation.`,
      action: 'accept_risk',
      priority: 'high',
    });
  }

  return suggestions;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function summarizeProjectContext(projectContext: any): ProjectContextSummary {
  const summary: ProjectContextSummary = {};

  if (projectContext?.refusedAlternatives && projectContext.refusedAlternatives.length > 0) {
    summary.refusedAlternativesCount = projectContext.refusedAlternatives.length;
    summary.refusedAlternatives = projectContext.refusedAlternatives.slice(0, 3);
  }

  if (projectContext?.validatedWithReserves && projectContext.validatedWithReserves.length > 0) {
    summary.validatedWithReservesCount = projectContext.validatedWithReserves.length;
  }

  if (projectContext?.optimizationsRefused && projectContext.optimizationsRefused.length > 0) {
    summary.optimizationsRefusedCount = projectContext.optimizationsRefused.length;
  }

  if (projectContext?.attentionPoints && projectContext.attentionPoints.length > 0) {
    summary.attentionPointsCount = projectContext.attentionPoints.length;
    summary.attentionPoints = projectContext.attentionPoints.slice(0, 3);
  }

  return summary;
}