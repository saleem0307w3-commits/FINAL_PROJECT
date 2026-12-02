import { afterEach, describe, expect, it, vi } from 'vitest';

import { generateGroq } from './groq';
import { GROQ_URL, OPENROUTER_URL } from './openai';
import { generateOpenRouter } from './openrouter';
import type { ProviderResult } from '../types';
import type { ProviderArgs } from './shared';

const args: ProviderArgs = {
  apiKey: 'test-key',
  model: 'test-model',
  systemPrompt: 'Be concise.',
  messages: [{ role: 'user', content: 'Hi' }],
  timeoutMs: 1000,
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe.each([
  ['Groq', generateGroq, GROQ_URL],
  ['OpenRouter', generateOpenRouter, OPENROUTER_URL],
] as const)('%s provider', (_label, generate, expectedUrl) => {
  it('uses its OpenAI-compatible endpoint and returns normalized usage', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: 'Hello!' } }],
          usage: {
            prompt_tokens: 8,
            completion_tokens: 3,
            total_tokens: 11,
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const result: ProviderResult = await generate(args);

    expect(result.text).toBe('Hello!');
    expect(result.usage).toEqual({
      promptTokens: 8,
      completionTokens: 3,
      totalTokens: 11,
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(expectedUrl);
    expect((init.headers as Record<string, string>).Authorization).toBe(
      'Bearer test-key',
    );
    expect(JSON.parse(init.body as string).model).toBe('test-model');
  });
});
