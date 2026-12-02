import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  convertToUsdt,
  getUsdtRateInfo,
  usdtPerCurrency,
} from './usdt-rate';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('usdt-rate', () => {
  it('computes USDT per billing currency from fiat and USDT prices', () => {
    const info = {
      fetchedAt: '2026-11-29T00:00:00.000Z',
      usdtPerUsd: 0.999,
      pegFallback: false,
      usdRates: { USD: 1, INR: 83.5 },
      currencyUpdatedAt: null,
    };

    const rate = usdtPerCurrency(info, 'inr');
    expect(rate).toBeCloseTo(1 / (83.5 * 0.999), 10);
    expect(convertToUsdt(83.5, rate)).toBeCloseTo(1 / 0.999, 8);
  });

  it('returns null for unknown currencies and unavailable costs', () => {
    const info = {
      fetchedAt: '2026-11-29T00:00:00.000Z',
      usdtPerUsd: 1,
      pegFallback: true,
      usdRates: { USD: 1 },
      currencyUpdatedAt: null,
    };

    expect(usdtPerCurrency(info, 'XYZ')).toBeNull();
    expect(usdtPerCurrency(info, null)).toBeNull();
    expect(convertToUsdt(null, 1)).toBeNull();
    expect(convertToUsdt(5, null)).toBeNull();
  });

  it('mocks the public rate APIs and falls back to the USDT peg when price is missing', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.includes('coingecko')) {
          return {
            ok: false,
            status: 503,
            json: async () => ({}),
          } as Response;
        }
        return {
          ok: true,
          status: 200,
          json: async () => ({
            rates: { USD: 1, EUR: 0.92 },
            time_last_update_utc: 'Sat, 28 Nov 2026 00:00:01 +0000',
          }),
        } as Response;
      }),
    );

    const info = await getUsdtRateInfo(true);
    expect(info.pegFallback).toBe(true);
    expect(info.usdtPerUsd).toBe(1);
    expect(info.usdRates.EUR).toBe(0.92);
    expect(usdtPerCurrency(info, 'EUR')).toBeCloseTo(1 / 0.92, 10);
  });
});
