// Estimation locale du devis JLCPCB (pure : aucun import Node, utilisable cote client).

export interface JlcpcbQuoteInput {
  widthMm: number;
  heightMm: number;
  layers: 2 | 4;
  quantity: number;
}

export interface JlcpcbQuoteResult {
  ok: boolean;
  configured: boolean;
  /** true = estimation locale, aucun appel réseau effectué. */
  estimated?: boolean;
  price?: number;
  currency?: string;
  deliveryDays?: number;
  message?: string;
}

export const MISSING_CREDENTIALS_MESSAGE =
  'Devis estimé (credentials JLCPCB absents). Pour un devis en temps réel, configurez-les dans .env (voir docs/TECHNIQUE.md).';

/** Estimation déterministe : surface, couches et quantité, sans réseau. */
export function estimateJlcpcbQuote(input: JlcpcbQuoteInput): JlcpcbQuoteResult {
  const areaCm2 = (Math.max(1, input.widthMm) * Math.max(1, input.heightMm)) / 100;
  const layerFactor = input.layers === 4 ? 0.9 : 0.45;
  const volumeDiscount = input.quantity >= 100 ? 0.6 : input.quantity >= 10 ? 0.8 : 1;
  const unitPrice = Math.round((3 + areaCm2 * layerFactor * volumeDiscount) * 100) / 100;
  const price = Math.round((unitPrice * Math.max(1, input.quantity) + 6) * 100) / 100;
  return {
    ok: true,
    configured: false,
    estimated: true,
    price,
    currency: 'USD',
    deliveryDays: 7,
    message: MISSING_CREDENTIALS_MESSAGE,
  };
}
