'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ExternalLink,
  Loader2,
  RefreshCw,
  Wallet,
  XCircle,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { SettingsPanelHead } from './settings-panel-head';
import {
  connectionDisplayName,
  connectionLabel,
  type WhatsAppConnectionWithCounter,
} from '@/lib/whatsapp/connection-types';
import type { ConnectionBilling } from '@/lib/whatsapp/billing';

const META_BILLING_URL = 'https://business.facebook.com/latest/billing_hub';
const RANGES = [
  { days: 7, label: 'Last 7 days' },
  { days: 30, label: 'Last 30 days' },
  { days: 90, label: 'Last 90 days' },
];

interface UsdtInfo {
  rate: number | null;
  usdtPerUsd: number;
  pegFallback: boolean;
  fetchedAt: string;
  currencyUpdatedAt: string | null;
}

interface Report {
  billing?: ConnectionBilling;
  usdt?: UsdtInfo;
  phoneNumber?: string | null;
  error?: string;
  loading?: boolean;
}

function formatCost(cost: number | null, currency: string | null): string {
  if (cost === null) return 'Not available';
  if (!currency) return cost.toFixed(2);
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(cost);
  } catch {
    return `${cost.toFixed(2)} ${currency}`;
  }
}

function formatUsdt(amount: number | null, rate: number | null): string {
  if (amount === null) return 'Not available';
  if (rate === null) return 'Rate unavailable';
  return `${(amount * rate).toFixed(2)} USDT`;
}

function formatUsdtValue(value: number | null): string {
  if (value === null) return 'Rate unavailable';
  return `${value.toFixed(2)} USDT`;
}

function formatCount(value: number): string {
  return new Intl.NumberFormat().format(value);
}

export function PaymentsPanel() {
  const [connections, setConnections] = useState<WhatsAppConnectionWithCounter[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [days, setDays] = useState(30);
  const [reports, setReports] = useState<Record<string, Report>>({});
  const [refreshKey, setRefreshKey] = useState(0);

  const loadConnections = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/whatsapp/connections', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
      const list = (data.connections ?? []) as WhatsAppConnectionWithCounter[];
      setConnections(list);
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load connections.');
      setConnections([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadConnections();
  }, [loadConnections]);

  useEffect(() => {
    if (connections.length === 0) {
      setReports({});
      return;
    }
    let cancelled = false;
    setReports(
      Object.fromEntries(
        connections.map((connection) => [connection.id, { loading: true }]),
      ),
    );

    (async () => {
      for (const connection of connections) {
        if (cancelled) return;
        try {
          const params = new URLSearchParams({ days: String(days) });
          if (refreshKey > 0) params.set('refresh', '1');
          const res = await fetch(
            `/api/whatsapp/connections/${connection.id}/billing?${params.toString()}`,
            { cache: 'no-store' },
          );
          const data = await res.json().catch(() => ({}));
          if (cancelled) return;
          if (!res.ok) {
            setReports((prev) => ({
              ...prev,
              [connection.id]: {
                ...prev[connection.id],
                loading: false,
                error: data?.error || `HTTP ${res.status}`,
              },
            }));
            continue;
          }
          setReports((prev) => ({
            ...prev,
            [connection.id]: {
              loading: false,
              billing: data.billing as ConnectionBilling,
              usdt: data.usdt as UsdtInfo | undefined,
              phoneNumber: data.phoneNumber as string | null | undefined,
            },
          }));
        } catch (err) {
          if (cancelled) return;
          setReports((prev) => ({
            ...prev,
            [connection.id]: {
              ...prev[connection.id],
              loading: false,
              error: err instanceof Error ? err.message : 'Failed to load billing data.',
            },
          }));
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [connections, days, refreshKey]);

  const totals = useMemo(() => {
    const currencies = new Set<string>();
    let cost = 0;
    let costUsdt = 0;
    let billableVolume = 0;
    let withData = 0;
    let hasCost = false;
    let hasUsdt = false;
    let pegFallback = false;
    for (const report of Object.values(reports)) {
      const billing = report.billing;
      if (!billing || billing.dataPointCount === 0) continue;
      withData += 1;
      billableVolume += billing.billableVolume;
      if (billing.currency) currencies.add(billing.currency);
      if (report.usdt?.pegFallback) pegFallback = true;
      if (billing.cost !== null) {
        hasCost = true;
        cost += billing.cost;
        const rate = report.usdt?.rate ?? null;
        if (rate !== null) {
          hasUsdt = true;
          costUsdt += billing.cost * rate;
        }
      }
    }
    return {
      cost: hasCost ? cost : null,
      costUsdt: hasUsdt ? costUsdt : null,
      currency: currencies.size === 1 ? [...currencies][0] : null,
      billableVolume,
      withData,
      pegFallback,
    };
  }, [reports]);

  const hasAnyError = Object.values(reports).some((report) => Boolean(report.error));

  return (
    <div className="space-y-4">
      <SettingsPanelHead
        title="Payments"
        description="Read-only billing overview for every connected WhatsApp number, fetched directly from Meta and shown in USDT. Nothing here can change your payment method or send money."
        action={
          <div className="flex items-center gap-2">
            <Select value={String(days)} onValueChange={(value) => setDays(Number(value))}>
              <SelectTrigger className="h-8 w-36 border-border bg-card text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="border-border bg-popover">
                {RANGES.map((range) => (
                  <SelectItem key={range.days} value={String(range.days)}>
                    {range.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setRefreshKey((key) => key + 1)}
              disabled={connections.length === 0}
              className="border-border text-muted-foreground"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
          </div>
        }
      />

      <Alert className="border-sky-500/30 bg-sky-500/5">
        <AlertTriangle className="h-4 w-4 text-sky-400" />
        <AlertTitle className="text-sky-400">About these numbers</AlertTitle>
        <AlertDescription className="text-muted-foreground">
          Meta&apos;s Graph API exposes approximate message cost and volume, not card
          transactions. Actual charges, invoices and payment methods live in Meta
          Business Suite. USDT amounts are converted from Meta&apos;s billing currency and
          can differ slightly from the invoice.
        </AlertDescription>
      </Alert>

      <Card className="border-border bg-card">
        <CardContent className="space-y-4 p-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <p className="text-xs text-muted-foreground">Approximate spend (USDT)</p>
              <p className="mt-1 text-2xl font-semibold text-foreground">
                {formatUsdtValue(totals.costUsdt)}
              </p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {totals.costUsdt !== null
                  ? `Meta reports ${formatCost(totals.cost, totals.currency)}`
                  : 'USDT rate unavailable for one or more numbers'}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Billable messages</p>
              <p className="mt-1 text-2xl font-semibold text-foreground">
                {formatCount(totals.billableVolume)}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Numbers with data</p>
              <p className="mt-1 text-2xl font-semibold text-foreground">
                {formatCount(totals.withData)}
                <span className="ml-1 text-sm font-normal text-muted-foreground">
                  / {connections.length}
                </span>
              </p>
            </div>
          </div>
          <p className="border-t border-border pt-3 text-[10px] text-muted-foreground">
            USDT conversion: fiat rates by{' '}
            <a
              href="https://www.exchangerate-api.com"
              target="_blank"
              rel="noreferrer"
              className="text-primary hover:underline"
            >
              Exchange Rate API
            </a>
            , USDT price by{' '}
            <a
              href="https://www.coingecko.com"
              target="_blank"
              rel="noreferrer"
              className="text-primary hover:underline"
            >
              CoinGecko
            </a>
            {totals.pegFallback ? ' (USDT price unavailable; 1 USDT ≈ 1 USD used)' : ''}.
          </p>
        </CardContent>
      </Card>

      {hasAnyError && (
        <p className="flex items-center gap-1.5 text-xs text-amber-400">
          <AlertTriangle className="h-3.5 w-3.5" />
          One or more numbers could not be loaded. Check its access token and WABA ID
          in the WhatsApp section.
        </p>
      )}

      {loading ? (
        <div className="flex h-40 items-center justify-center rounded-xl border border-border bg-card">
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
        </div>
      ) : loadError ? (
        <Alert className="border-red-500/30 bg-red-500/5">
          <XCircle className="h-4 w-4 text-red-400" />
          <AlertTitle className="text-red-400">Could not load connections</AlertTitle>
          <AlertDescription className="text-muted-foreground">
            {loadError}
          </AlertDescription>
        </Alert>
      ) : connections.length === 0 ? (
        <Card className="border-border bg-card">
          <CardContent className="flex flex-col items-center gap-2 p-10 text-center">
            <Wallet className="h-6 w-6 text-muted-foreground" />
            <p className="text-sm font-medium text-foreground">No connected numbers</p>
            <p className="text-xs text-muted-foreground">
              Add a WhatsApp connection first, then its Meta billing overview appears here.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {connections.map((connection) => {
            const report = reports[connection.id] ?? { loading: true };
            const billing = report.billing;
            return (
              <Card key={connection.id} className="border-border bg-card">
                <CardContent className="space-y-4 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary">
                          {connectionLabel(connection)}
                        </span>
                        <h3 className="truncate text-sm font-semibold text-foreground">
                          {connectionDisplayName(connection)}
                        </h3>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">
                        {report.phoneNumber ||
                          connection.phone_number ||
                          'Phone number not available'}
                      </p>
                    </div>
                    {billing?.paymentMethodAttached === true && (
                      <span className="shrink-0 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-400">
                        Card attached
                      </span>
                    )}
                  </div>

                  {report.loading ? (
                    <div className="flex h-20 items-center justify-center">
                      <Loader2 className="h-5 w-5 animate-spin text-primary" />
                    </div>
                  ) : report.error ? (
                    <p className="rounded-md border border-red-500/20 bg-red-500/5 px-2 py-2 text-xs text-red-400">
                      {report.error}
                    </p>
                  ) : billing ? (
                    <>
                      <div>
                        <p className="text-xs text-muted-foreground">
                          {RANGES.find((range) => range.days === days)?.label}
                        </p>
                        <p className="mt-0.5 text-2xl font-semibold text-foreground">
                          {formatUsdt(billing.cost, report.usdt?.rate ?? null)}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {formatCost(billing.cost, billing.currency)}
                          {report.usdt?.rate != null &&
                            ` · 1 ${billing.currency ?? 'unit'} ≈ ${report.usdt.rate.toFixed(6)} USDT`}
                        </p>
                      </div>

                      <dl className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-muted/30 p-3 text-[11px]">
                        <div>
                          <dt className="text-muted-foreground">Billable messages</dt>
                          <dd className="font-medium text-foreground">
                            {formatCount(billing.billableVolume)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-muted-foreground">Free messages</dt>
                          <dd className="font-medium text-foreground">
                            {formatCount(billing.freeVolume)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-muted-foreground">Billing currency</dt>
                          <dd className="font-medium text-foreground">
                            {billing.currency ?? 'Not available'}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-muted-foreground">Payment method</dt>
                          <dd className="font-medium text-foreground">
                            {billing.paymentMethodAttached === true
                              ? 'Attached'
                              : billing.paymentMethodAttached === false
                                ? 'Not attached'
                                : 'Not available'}
                          </dd>
                        </div>
                      </dl>

                      {billing.categories.length > 0 ? (
                        <div className="space-y-1.5">
                          <p className="text-[11px] font-semibold text-muted-foreground">
                            Message categories
                          </p>
                          {billing.categories.slice(0, 6).map((category) => (
                            <div
                              key={`${category.category}:${category.pricingType}`}
                              className="flex items-center justify-between gap-2 text-[11px]"
                            >
                              <span className="truncate text-muted-foreground">
                                {category.category} · {category.pricingType}
                              </span>
                              <span className="shrink-0 text-foreground">
                                {formatCount(category.volume)} ·{' '}
                                {formatUsdt(category.cost, report.usdt?.rate ?? null)}
                                <span className="ml-1 text-muted-foreground">
                                  ({formatCost(category.cost, billing.currency)})
                                </span>
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-[11px] text-muted-foreground">
                          No delivered messages in this period.
                        </p>
                      )}

                      {billing.unmatchedPointCount > 0 && (
                        <p className="text-[11px] text-amber-400">
                          {formatCount(billing.unmatchedPointCount)} data point(s) on
                          other numbers of this WABA were excluded.
                        </p>
                      )}
                    </>
                  ) : null}

                  <div className="flex items-center justify-between border-t border-border pt-3">
                    <span className="text-[11px] text-muted-foreground">
                      {billing?.fetchedAt
                        ? `Fetched ${new Date(billing.fetchedAt).toLocaleTimeString()}`
                        : 'Meta Business Suite'}
                    </span>
                    <a
                      href={META_BILLING_URL}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline"
                    >
                      View in Meta
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
