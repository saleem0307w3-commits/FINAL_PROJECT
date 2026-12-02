const FX_URL = 'https://open.er-api.com/v6/latest/USD';
const USDT_URL =
  'https://api.coingecko.com/api/v3/simple/price?ids=tether&vs_currencies=usd&include_last_updated_at=true';
const CACHE_TTL_MS = 10 * 60_000;

export interface UsdtRateInfo {
  fetchedAt: string;
  usdtPerUsd: number;
  pegFallback: boolean;
  usdRates: Record<string, number>;
  currencyUpdatedAt: string | null;
}

let cached: { info: UsdtRateInfo; expiresAt: number } | null = null;

export function usdtPerCurrency(
  info: UsdtRateInfo,
  currency: string | null | undefined,
): number | null {
  if (!currency) return null;
  const usdPerUnit = info.usdRates[currency.trim().toUpperCase()];
  if (typeof usdPerUnit !== 'number' || !Number.isFinite(usdPerUnit) || usdPerUnit <= 0) {
    return null;
  }
  if (!Number.isFinite(info.usdtPerUsd) || info.usdtPerUsd <= 0) return null;
  return 1 / (usdPerUnit * info.usdtPerUsd);
}

export function convertToUsdt(amount: number | null, rate: number | null): number | null {
  if (amount === null || rate === null) return null;
  if (!Number.isFinite(amount) || !Number.isFinite(rate)) return null;
  return amount * rate;
}

async function fetchJson(url: string, signal: AbortSignal): Promise<Record<string, unknown>> {
  const response = await fetch(url, { cache: 'no-store', signal });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return (await response.json()) as Record<string, unknown>;
}

export async function getUsdtRateInfo(force = false): Promise<UsdtRateInfo> {
  if (!force && cached && cached.expiresAt > Date.now()) return cached.info;

  const signal = AbortSignal.timeout(8_000);
  const [fxResult, coinResult] = await Promise.allSettled([
    fetchJson(FX_URL, signal),
    fetchJson(USDT_URL, signal),
  ]);

  const fx = fxResult.status === 'fulfilled' ? fxResult.value : {};
  const rawRates = fx.rates;
  const usdRates: Record<string, number> = {};
  if (rawRates && typeof rawRates === 'object') {
    for (const [code, value] of Object.entries(rawRates as Record<string, unknown>)) {
      if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
        usdRates[code.toUpperCase()] = value;
      }
    }
  }
  if (usdRates.USD === undefined) usdRates.USD = 1;

  let usdtPerUsd = 1;
  let pegFallback = true;
  if (coinResult.status === 'fulfilled') {
    const tether = coinResult.value.tether;
    if (tether && typeof tether === 'object') {
      const price = (tether as Record<string, unknown>).usd;
      if (typeof price === 'number' && Number.isFinite(price) && price > 0) {
        usdtPerUsd = price;
        pegFallback = false;
      }
    }
  }

  const info: UsdtRateInfo = {
    fetchedAt: new Date().toISOString(),
    usdtPerUsd,
    pegFallback,
    usdRates,
    currencyUpdatedAt:
      typeof fx.time_last_update_utc === 'string' ? fx.time_last_update_utc : null,
  };
  cached = { info, expiresAt: Date.now() + CACHE_TTL_MS };
  return info;
}
