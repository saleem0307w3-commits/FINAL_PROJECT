import { normalizePhone } from './phone-utils';

const GRAPH_API_VERSION = 'v27.0';
const GRAPH_API_BASE = `https://graph.facebook.com/${GRAPH_API_VERSION}`;
const BILLING_CACHE_TTL_MS = 60_000;

export type BillingGranularity = 'HALF_HOUR' | 'DAILY' | 'MONTHLY';

export interface BillingPeriod {
  start: number;
  end: number;
  granularity: BillingGranularity;
}

export interface BillingCategory {
  category: string;
  pricingType: string;
  volume: number;
  cost: number | null;
}

export interface ConnectionBilling {
  wabaId: string;
  currency: string | null;
  paymentMethodAttached: boolean | null;
  period: {
    start: string;
    end: string;
    granularity: BillingGranularity;
  };
  totalVolume: number;
  billableVolume: number;
  freeVolume: number;
  cost: number | null;
  categories: BillingCategory[];
  dataPointCount: number;
  unmatchedPointCount: number;
  fetchedAt: string;
}

interface RawDataPoint {
  start?: number;
  end?: number;
  phone_number?: string;
  country?: string;
  pricing_type?: string;
  pricing_category?: string;
  tier?: string;
  volume?: number;
  cost?: number;
}

interface RawBilling {
  id?: string;
  currency?: string | null;
  primary_funding_id?: string | number | null;
  pricing_analytics?: {
    data?: { data_points?: RawDataPoint[] }[];
  };
}

interface CacheEntry {
  expiresAt: number;
  raw: RawBilling;
}

const billingCache = new Map<string, CacheEntry>();

export class BillingError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'BillingError';
    this.status = status;
  }
}

function billingFields(period: BillingPeriod, phoneNumber: string | null): string {
  const parts = [
    'id',
    'currency',
    'primary_funding_id',
    `pricing_analytics.start(${period.start})`,
    `.end(${period.end})`,
    `.granularity(${period.granularity})`,
    '.metric_types(VOLUME,COST)',
    '.dimensions(PHONE,PRICING_CATEGORY,PRICING_TYPE)',
  ];
  const digits = normalizePhone(phoneNumber ?? '');
  if (digits) parts.push(`.phone_numbers(${digits})`);
  return parts.join('');
}

async function fetchRawBilling(
  args: {
    wabaId: string;
    accessToken: string;
    period: BillingPeriod;
    phoneNumber: string | null;
    refresh: boolean;
  },
): Promise<RawBilling> {
  const { wabaId, accessToken, period, phoneNumber, refresh } = args;
  if (!/^\d+$/.test(wabaId)) {
    throw new BillingError('This connection has no valid WhatsApp Business Account ID.', 400);
  }

  const cacheKey = `${wabaId}:${period.start}:${period.end}:${period.granularity}:${normalizePhone(phoneNumber ?? '')}`;
  const cached = billingCache.get(cacheKey);
  if (!refresh && cached && cached.expiresAt > Date.now()) return cached.raw;

  const url = `${GRAPH_API_BASE}/${wabaId}?fields=${billingFields(period, phoneNumber)}`;
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: 'no-store',
    });
  } catch {
    throw new BillingError('Meta could not be reached. Please try again.', 502);
  }

  if (!response.ok) {
    let message = `Meta API error (HTTP ${response.status}).`;
    try {
      const body = (await response.json()) as {
        error?: {
          message?: string;
          error_data?: { details?: string };
        };
      };
      message = body.error?.error_data?.details || body.error?.message || message;
    } catch {
      void 0;
    }
    throw new BillingError(message, response.status === 401 || response.status === 403 ? 403 : 502);
  }

  const raw = (await response.json()) as RawBilling;
  billingCache.set(cacheKey, { expiresAt: Date.now() + BILLING_CACHE_TTL_MS, raw });
  return raw;
}

export function summarizeBilling(
  raw: RawBilling,
  args: {
    wabaId: string;
    phoneNumber: string | null;
    period: BillingPeriod;
  },
): ConnectionBilling {
  const digits = normalizePhone(args.phoneNumber ?? '');
  const points = raw.pricing_analytics?.data?.flatMap((group) => group.data_points ?? []) ?? [];

  let totalVolume = 0;
  let billableVolume = 0;
  let freeVolume = 0;
  let cost: number | null = null;
  let dataPointCount = 0;
  let unmatchedPointCount = 0;
  const categories = new Map<string, BillingCategory>();

  for (const point of points) {
    const pointDigits = normalizePhone(point.phone_number ?? '');
    if (digits && pointDigits && pointDigits !== digits) {
      unmatchedPointCount += 1;
      continue;
    }

    const volume = typeof point.volume === 'number' && Number.isFinite(point.volume) ? point.volume : 0;
    const pointCost = typeof point.cost === 'number' && Number.isFinite(point.cost) ? point.cost : null;
    const category = point.pricing_category || 'UNCATEGORIZED';
    const pricingType = point.pricing_type || 'UNKNOWN';
    const key = `${category}:${pricingType}`;

    dataPointCount += 1;
    totalVolume += volume;
    if (pricingType === 'REGULAR') billableVolume += volume;
    else freeVolume += volume;
    if (pointCost !== null) cost = (cost ?? 0) + pointCost;

    const existing = categories.get(key) ?? {
      category,
      pricingType,
      volume: 0,
      cost: null,
    };
    existing.volume += volume;
    if (pointCost !== null) existing.cost = (existing.cost ?? 0) + pointCost;
    categories.set(key, existing);
  }

  return {
    wabaId: args.wabaId,
    currency: typeof raw.currency === 'string' && raw.currency.trim() ? raw.currency : null,
    paymentMethodAttached:
      raw.primary_funding_id === undefined || raw.primary_funding_id === null
        ? null
        : String(raw.primary_funding_id).trim().length > 0,
    period: {
      start: new Date(args.period.start * 1000).toISOString(),
      end: new Date(args.period.end * 1000).toISOString(),
      granularity: args.period.granularity,
    },
    totalVolume,
    billableVolume,
    freeVolume,
    cost,
    categories: [...categories.values()].sort((a, b) => b.volume - a.volume),
    dataPointCount,
    unmatchedPointCount,
    fetchedAt: new Date().toISOString(),
  };
}

export async function fetchConnectionBilling(
  args: {
    wabaId: string;
    accessToken: string;
    phoneNumber: string | null;
    period: BillingPeriod;
    refresh?: boolean;
  },
): Promise<ConnectionBilling> {
  const raw = await fetchRawBilling({
    wabaId: args.wabaId,
    accessToken: args.accessToken,
    period: args.period,
    phoneNumber: args.phoneNumber,
    refresh: args.refresh === true,
  });
  return summarizeBilling(raw, {
    wabaId: args.wabaId,
    phoneNumber: args.phoneNumber,
    period: args.period,
  });
}
