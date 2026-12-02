import type { SupabaseClient } from '@supabase/supabase-js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  findLatestInboundWamid,
  showTypingBeforeSend,
} from './typing-before-send';

const h = vi.hoisted(() => ({
  sendTypingIndicator: vi.fn(async () => undefined),
}));

vi.mock('./meta-api', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  sendTypingIndicator: h.sendTypingIndicator,
}));

function messageDb(row: Record<string, unknown> | null): SupabaseClient {
  return {
    from(table: string) {
      if (table !== 'messages') throw new Error(`unexpected table ${table}`);
      const builder: Record<string, unknown> = {};
      builder.select = () => builder;
      builder.eq = () => builder;
      builder.order = () => builder;
      builder.limit = () => builder;
      builder.maybeSingle = async () => ({ data: row, error: null });
      return builder;
    },
  } as unknown as SupabaseClient;
}

beforeEach(() => {
  h.sendTypingIndicator.mockReset();
  h.sendTypingIndicator.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('findLatestInboundWamid', () => {
  it('returns the newest inbound wamid from the conversation', async () => {
    const row = {
      message_id: 'wamid.inbound-2',
      created_at: new Date().toISOString(),
    };
    await expect(findLatestInboundWamid(messageDb(row), 'cv-1')).resolves.toBe(
      'wamid.inbound-2',
    );
  });

  it('ignores rows without a wamid or older than a day', async () => {
    await expect(
      findLatestInboundWamid(messageDb({ message_id: null }), 'cv-1'),
    ).resolves.toBeNull();
    await expect(
      findLatestInboundWamid(
        messageDb({
          message_id: 'wamid.old',
          created_at: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString(),
        }),
        'cv-1',
      ),
    ).resolves.toBeNull();
  });
});

describe('showTypingBeforeSend', () => {
  const base = {
    conversationId: 'cv-1',
    phoneNumberId: 'pn-1',
    accessToken: 'tok',
    delayMs: 0,
  };

  it('sends the indicator for an explicit inbound wamid', async () => {
    await showTypingBeforeSend({
      ...base,
      db: messageDb(null),
      inboundMessageId: 'wamid.inbound-1',
    });
    expect(h.sendTypingIndicator).toHaveBeenCalledWith({
      phoneNumberId: 'pn-1',
      accessToken: 'tok',
      messageId: 'wamid.inbound-1',
    });
  });

  it('looks up the inbound wamid when the caller has none', async () => {
    await showTypingBeforeSend({
      ...base,
      db: messageDb({
        message_id: 'wamid.latest',
        created_at: new Date().toISOString(),
      }),
    });
    expect(h.sendTypingIndicator).toHaveBeenCalledWith({
      phoneNumberId: 'pn-1',
      accessToken: 'tok',
      messageId: 'wamid.latest',
    });
  });

  it('skips the indicator when no inbound wamid is available', async () => {
    await showTypingBeforeSend({ ...base, db: messageDb(null) });
    expect(h.sendTypingIndicator).not.toHaveBeenCalled();
  });

  it('never blocks the send when Meta rejects the indicator', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    h.sendTypingIndicator.mockRejectedValueOnce(new Error('Meta API error: 400'));
    await expect(
      showTypingBeforeSend({
        ...base,
        db: messageDb(null),
        inboundMessageId: 'wamid.bad',
      }),
    ).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith(
      '[whatsapp typing] skipped:',
      'Meta API error: 400',
    );
  });
});
