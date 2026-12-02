import { afterEach, describe, expect, it, vi } from 'vitest';

import { generateGoogle } from './google';

const args = {
  apiKey: 'test-key',
  model: 'gemini-3.5-flash-lite',
  systemPrompt: 'Be concise.',
  messages: [
    { role: 'user' as const, content: 'Hi' },
    { role: 'assistant' as const, content: 'Hello' },
    { role: 'user' as const, content: 'How are you?' },
  ],
  timeoutMs: 1000,
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('generateGoogle', () => {
  it('calls Gemini generateContent and returns normalized text + usage', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: 'I am well, thanks!' }] } }],
          usageMetadata: {
            promptTokenCount: 12,
            candidatesTokenCount: 5,
            totalTokenCount: 17,
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await generateGoogle(args);

    expect(result.text).toBe('I am well, thanks!');
    expect(result.usage).toEqual({
      promptTokens: 12,
      completionTokens: 5,
      totalTokens: 17,
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
    );
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe(
      'test-key',
    );
    const body = JSON.parse(init.body as string);
    expect(body.systemInstruction.parts[0].text).toBe('Be concise.');
    expect(body.contents.map((c: { role: string }) => c.role)).toEqual([
      'user',
      'model',
      'user',
    ]);
  });

  it('throws a typed error when Gemini returns no text', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ candidates: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );

    await expect(generateGoogle(args)).rejects.toMatchObject({
      code: 'empty_response',
    });
  });
});
