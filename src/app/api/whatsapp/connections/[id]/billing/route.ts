import { NextResponse } from 'next/server';

import { requireRole, toErrorResponse } from '@/lib/auth/account';
import {
  BillingError,
  fetchConnectionBilling,
  type BillingPeriod,
} from '@/lib/whatsapp/billing';
import { loadConnectionCredentials } from '@/lib/whatsapp/connections';
import { getPhoneNumberHealth } from '@/lib/whatsapp/meta-api';
import { getUsdtRateInfo, usdtPerCurrency } from '@/lib/whatsapp/usdt-rate';

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALLOWED_DAYS = new Set([7, 30, 90]);

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    if (!UUID_RE.test(id)) {
      return NextResponse.json({ error: 'Invalid connection id.' }, { status: 400 });
    }

    const url = new URL(request.url);
    const days = Number(url.searchParams.get('days') ?? '30');
    if (!ALLOWED_DAYS.has(days)) {
      return NextResponse.json(
        { error: 'days must be one of 7, 30 or 90.' },
        { status: 400 },
      );
    }

    const { supabase, accountId } = await requireRole('viewer');

    let loaded;
    try {
      loaded = await loadConnectionCredentials(supabase, accountId, id);
    } catch {
      return NextResponse.json(
        { error: 'Connection not found, or its access token cannot be decrypted.' },
        { status: 404 },
      );
    }

    if (!loaded.connection.waba_id) {
      return NextResponse.json(
        {
          error:
            'This connection has no WhatsApp Business Account ID. Edit the connection and add its WABA ID to view Meta billing data.',
        },
        { status: 400 },
      );
    }

    let phoneNumber = loaded.connection.phone_number;
    if (!phoneNumber) {
      try {
        const health = await getPhoneNumberHealth({
          phoneNumberId: loaded.connection.phone_number_id,
          accessToken: loaded.accessToken,
        });
        phoneNumber = health.display_phone_number ?? null;
      } catch {
        phoneNumber = null;
      }
    }

    if (!phoneNumber) {
      return NextResponse.json(
        {
          error:
            'This connection has no phone number on file and its number could not be read from Meta. Add the phone number to the connection to view per-number billing.',
        },
        { status: 400 },
      );
    }

    const end = Math.floor(Date.now() / 1000);
    const period: BillingPeriod = {
      start: end - days * 24 * 60 * 60,
      end,
      granularity: 'DAILY',
    };

    const refresh = url.searchParams.get('refresh') === '1';
    const billing = await fetchConnectionBilling({
      wabaId: loaded.connection.waba_id,
      accessToken: loaded.accessToken,
      phoneNumber,
      period,
      refresh,
    });
    const rateInfo = await getUsdtRateInfo(refresh);

    return NextResponse.json({
      success: true,
      phoneNumber,
      billing,
      usdt: {
        rate: usdtPerCurrency(rateInfo, billing.currency),
        usdtPerUsd: rateInfo.usdtPerUsd,
        pegFallback: rateInfo.pegFallback,
        fetchedAt: rateInfo.fetchedAt,
        currencyUpdatedAt: rateInfo.currencyUpdatedAt,
      },
    });
  } catch (error) {
    if (error instanceof BillingError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return toErrorResponse(error);
  }
}
