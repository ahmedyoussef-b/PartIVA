import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { estimateJlcpcbQuote, getJlcpcbQuote, hasJLCPCBCredentials } from './jlcpcb-quote';

const KEYS = [
  'JLCPCB_APP_ID',
  'JLCPCB_API_KEY',
  'JLCPCB_ACCESS_KEY',
  'JLCPCB_SECRET_KEY',
  'JLCPCB_API_SECRET',
  'JLCPCB_ENDPOINT',
  'JLCPCB_QUOTE_PATH',
];
const saved: Record<string, string | undefined> = {};

describe('jlcpcb-quote', () => {
  beforeEach(() => {
    for (const key of KEYS) {
      saved[key] = process.env[key];
      delete process.env[key];
    }
  });

  afterEach(() => {
    for (const key of KEYS) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
    vi.unstubAllGlobals();
  });

  it('renvoie un devis estimé sans credentials', async () => {
    expect(hasJLCPCBCredentials()).toBe(false);
    const quote = await getJlcpcbQuote({ widthMm: 100, heightMm: 80, layers: 2, quantity: 5 });
    expect(quote.ok).toBe(true);
    expect(quote.estimated).toBe(true);
    expect(quote.price).toBeGreaterThan(0);
    expect(quote.message).toContain('Devis estimé');
  });

  it('l’estimation croît avec la surface, les couches et la quantité', () => {
    const small = estimateJlcpcbQuote({ widthMm: 50, heightMm: 50, layers: 2, quantity: 5 })!;
    const big = estimateJlcpcbQuote({ widthMm: 150, heightMm: 100, layers: 2, quantity: 5 })!;
    const fourLayers = estimateJlcpcbQuote({
      widthMm: 150,
      heightMm: 100,
      layers: 4,
      quantity: 5,
    })!;
    const bulk = estimateJlcpcbQuote({ widthMm: 150, heightMm: 100, layers: 4, quantity: 100 })!;
    expect(big.price!).toBeGreaterThan(small.price!);
    expect(fourLayers.price!).toBeGreaterThan(big.price!);
    expect(bulk.price!).toBeGreaterThan(fourLayers.price!);
  });

  it('appelle l’API réelle quand les credentials sont présents', async () => {
    process.env.JLCPCB_APP_ID = 'app';
    process.env.JLCPCB_ACCESS_KEY = 'access';
    process.env.JLCPCB_SECRET_KEY = 'secret';
    expect(hasJLCPCBCredentials()).toBe(true);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ data: { totalPrice: 12.5, currency: 'USD' } }),
      }),
    );
    const quote = await getJlcpcbQuote({ widthMm: 100, heightMm: 80, layers: 2, quantity: 5 });
    expect(quote).toMatchObject({ ok: true, configured: true, price: 12.5, currency: 'USD' });
    expect(quote.estimated).toBeUndefined();
  });

  it('affiche un message explicite sur erreur de credentials', async () => {
    process.env.JLCPCB_APP_ID = 'app';
    process.env.JLCPCB_ACCESS_KEY = 'access';
    process.env.JLCPCB_SECRET_KEY = 'secret';
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({ error: 'unauthorized' }),
      }),
    );
    const quote = await getJlcpcbQuote({ widthMm: 100, heightMm: 80, layers: 2, quantity: 5 });
    expect(quote.ok).toBe(false);
    expect(quote.message).toContain('Erreur de connexion à JLCPCB : vérifiez vos credentials');
  });
});
