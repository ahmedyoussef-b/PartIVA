// A.2 - Schemas Zod stricts des reponses LLM de placement (parsing tolerant fences).
import { z } from 'zod';
import { extractJsonObject } from './mgf';

export const PlacementComponentSchema = z.object({
  ref: z.string().min(1),
  xMm: z.number().finite(),
  yMm: z.number().finite(),
  rotationDeg: z.number().finite().min(0).max(360),
});

export const PlacementProposalSchema = z.object({
  placement: z.array(PlacementComponentSchema).min(1),
  rationale: z.string().min(1),
});

export const ComponentPlacementSchema = z.object({
  ref: z.string().min(1),
  xMm: z.number().finite(),
  yMm: z.number().finite(),
  rotationDeg: z.number().finite().min(0).max(360),
  rationale: z.string().min(1),
});

export type PlacementProposal = z.infer<typeof PlacementProposalSchema>;
export type ComponentPlacement = z.infer<typeof ComponentPlacementSchema>;

function parseWithSchema<T>(raw: string, schema: z.ZodType<T>): T {
  let json: unknown;
  try {
    json = JSON.parse(extractJsonObject(raw));
  } catch (e) {
    throw new Error(`JSON invalide: ${e instanceof Error ? e.message : String(e)}`);
  }
  const result = schema.safeParse(json);
  if (!result.success) {
    throw new Error(
      `Schéma invalide: ${result.error.issues
        .map((i) => `${i.path.join('.') || '(racine)'} - ${i.message}`)
        .join(' ; ')}`,
    );
  }
  return result.data;
}

/** Parse strict d'une proposition de placement complete (placement[] + rationale). */
export function parsePlacementProposal(raw: string): PlacementProposal {
  return parseWithSchema(raw, PlacementProposalSchema);
}

/** Parse strict d'une proposition pour un seul composant (A.7). */
export function parseComponentPlacement(raw: string): ComponentPlacement {
  return parseWithSchema(raw, ComponentPlacementSchema);
}

export const CrossReviewScoreSchema = z.object({
  source: z.string(),
  score: z.number().min(1).max(10),
  rationale: z.string(),
});

export const CrossReviewSchema = z.object({
  scores: z.array(CrossReviewScoreSchema).min(2),
  selectedSource: z.string(),
  overallRationale: z.string(),
});

export type CrossReview = z.infer<typeof CrossReviewSchema>;

// P2 - netlist : broches au format existant REF.PIN (ex. U1.4, D1.A, J1.VBUS).
export const PinRefSchema = z
  .string()
  .regex(/^[A-Za-z0-9_]+\.[A-Za-z0-9_]+$/, 'Format attendu : U1.4');

export const NetSchema = z.object({
  name: z.string().min(1),
  pins: z.array(PinRefSchema).min(2),
});

export const NetsProposalSchema = z.object({
  nets: z.array(NetSchema).min(1),
  rationale: z.string(),
});

export type NetsProposal = z.infer<typeof NetsProposalSchema>;

// Phase B - correction d'UN SEUL net (isolation stricte : aucune cle en trop).
export const SingleNetCorrectionSchema = z.strictObject({
  net: NetSchema,
  rationale: z.string(),
});

export type SingleNetCorrection = z.infer<typeof SingleNetCorrectionSchema>;

/** Parse strict d'une correction d'un seul net (0 ou 2+ nets -> throw). */
export function parseSingleNetCorrection(raw: string): SingleNetCorrection {
  return parseWithSchema(raw, SingleNetCorrectionSchema);
}

// Phase C - verdict IA sur un deplacement manuel.
export const MoveVerdictSchema = z.object({
  decision: z.enum(['validated', 'rejected']),
  score: z.number().min(0).max(100),
  rationale: z.string().min(1),
});

export type MoveVerdict = z.infer<typeof MoveVerdictSchema>;

export function parseMoveVerdict(raw: string): MoveVerdict {
  return parseWithSchema(raw, MoveVerdictSchema);
}

/** Parse strict d'une proposition de nets (P2). */
export function parseNetsProposal(raw: string): NetsProposal {
  return parseWithSchema(raw, NetsProposalSchema);
}

/** Parse strict du verdict de cross-review (C.4). */
export function parseCrossReview(raw: string): CrossReview {
  return parseWithSchema(raw, CrossReviewSchema);
}
