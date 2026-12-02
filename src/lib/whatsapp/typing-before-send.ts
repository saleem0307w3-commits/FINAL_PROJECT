import type { SupabaseClient } from '@supabase/supabase-js';

import { sendTypingIndicator } from '@/lib/whatsapp/meta-api';

const TYPING_VISIBLE_MS = 1_200;
const MAX_INBOUND_AGE_MS = 24 * 60 * 60 * 1_000;

export interface TypingBeforeSendArgs {
  db: SupabaseClient;
  conversationId: string;
  phoneNumberId: string;
  accessToken: string;
  inboundMessageId?: string | null;
  delayMs?: number;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function findLatestInboundWamid(
  db: SupabaseClient,
  conversationId: string,
): Promise<string | null> {
  try {
    const { data, error } = await db
      .from('messages')
      .select('message_id, created_at')
      .eq('conversation_id', conversationId)
      .eq('sender_type', 'customer')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error || !data || typeof data.message_id !== 'string' || !data.message_id) {
      return null;
    }

    const created = Date.parse(String(data.created_at ?? ''));
    const age = Date.now() - created;
    if (Number.isFinite(age) && (age < 0 || age > MAX_INBOUND_AGE_MS)) {
      return null;
    }
    return data.message_id;
  } catch {
    return null;
  }
}

export async function showTypingBeforeSend(args: TypingBeforeSendArgs): Promise<void> {
  try {
    const messageId =
      args.inboundMessageId || (await findLatestInboundWamid(args.db, args.conversationId));
    if (!messageId) return;

    await sendTypingIndicator({
      phoneNumberId: args.phoneNumberId,
      accessToken: args.accessToken,
      messageId,
    });

    const delay = args.delayMs ?? TYPING_VISIBLE_MS;
    if (delay > 0) await sleep(delay);
  } catch (err) {
    console.warn(
      '[whatsapp typing] skipped:',
      err instanceof Error ? err.message : String(err),
    );
  }
}
