import { describe, expect, it } from 'vitest';
import { summarizeBilling, type BillingPeriod } from './billing';

const period: BillingPeriod = {
  start: 1_740_000_000,
  end: 1_740_259_200,
  granularity: 'DAILY',
};

describe('summarizeBilling', () => {
  it('totals only the matching number and separates billable from free traffic', () => {
    const result = summarizeBilling(
      {
        currency: 'INR',
        primary_funding_id: '12345',
        pricing_analytics: {
          data: [
            {
              data_points: [
                {
                  phone_number: '919800000000',
                  pricing_category: 'MARKETING',
                  pricing_type: 'REGULAR',
                  volume: 100,
                  cost: 50.5,
                },
                {
                  phone_number: '+91 98000 00000',
                  pricing_category: 'SERVICE',
                  pricing_type: 'FREE_CUSTOMER_SERVICE',
                  volume: 20,
                  cost: 0,
                },
                {
                  phone_number: '919900000000',
                  pricing_category: 'UTILITY',
                  pricing_type: 'REGULAR',
                  volume: 999,
                  cost: 999,
                },
              ],
            },
          ],
        },
      },
      {
        wabaId: '123',
        phoneNumber: '+91 98000 00000',
        period,
      },
    );

    expect(result.totalVolume).toBe(120);
    expect(result.billableVolume).toBe(100);
    expect(result.freeVolume).toBe(20);
    expect(result.cost).toBe(50.5);
    expect(result.currency).toBe('INR');
    expect(result.paymentMethodAttached).toBe(true);
    expect(result.unmatchedPointCount).toBe(1);
    expect(result.categories).toHaveLength(2);
    expect(result.categories[0]).toMatchObject({
      category: 'MARKETING',
      pricingType: 'REGULAR',
      volume: 100,
      cost: 50.5,
    });
  });

  it('reports cost as unavailable when Meta omits it', () => {
    const result = summarizeBilling(
      {
        currency: 'USD',
        pricing_analytics: {
          data: [
            {
              data_points: [
                {
                  phone_number: '15551234567',
                  pricing_type: 'REGULAR',
                  pricing_category: 'UTILITY',
                  volume: 7,
                },
              ],
            },
          ],
        },
      },
      { wabaId: '123', phoneNumber: '+1 555 123 4567', period },
    );

    expect(result.billableVolume).toBe(7);
    expect(result.cost).toBeNull();
    expect(result.categories[0].cost).toBeNull();
    expect(result.paymentMethodAttached).toBeNull();
  });

  it('counts every point when no phone filter is known', () => {
    const result = summarizeBilling(
      {
        pricing_analytics: {
          data: [
            {
              data_points: [
                { phone_number: '111', volume: 3, pricing_type: 'REGULAR' },
                { phone_number: '222', volume: 4, pricing_type: 'REGULAR' },
              ],
            },
          ],
        },
      },
      { wabaId: '123', phoneNumber: null, period },
    );

    expect(result.totalVolume).toBe(7);
    expect(result.unmatchedPointCount).toBe(0);
    expect(result.currency).toBeNull();
  });
});
