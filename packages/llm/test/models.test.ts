import { describe, expect, it } from 'vitest';
import { listProviderModels } from '../src/models.ts';

type Sent = { url: string; headers: Headers };

function answering(...answers: [status: number, body: unknown][]) {
  const sent: Sent[] = [];
  const doFetch = ((input: string | URL | Request, init?: RequestInit) => {
    sent.push({
      url: input instanceof Request ? input.url : String(input),
      headers: new Headers(init?.headers),
    });
    const [status, body] = answers[Math.min(sent.length, answers.length) - 1]!;
    return Promise.resolve(
      new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json' },
      }),
    );
  }) as typeof fetch;
  return { doFetch, sent };
}

describe('listProviderModels', () => {
  it('takes Anthropic levels from the model itself', async () => {
    const yes = { supported: true };
    const no = { supported: false };
    const { doFetch, sent } = answering([
      200,
      {
        data: [
          {
            id: 'claude-a',
            display_name: 'Claude A',
            lifecycle: 'active',
            capabilities: {
              effort: { supported: true, low: yes, medium: yes, high: yes, xhigh: null, max: no },
            },
          },
          { id: 'claude-b', display_name: 'Claude B', lifecycle: 'active', capabilities: null },
          { id: 'claude-old', display_name: 'Old', lifecycle: 'retired', capabilities: null },
        ],
        has_more: false,
        first_id: null,
        last_id: null,
      },
    ]);
    expect(await listProviderModels('anthropic', 'k', doFetch)).toEqual([
      { id: 'claude-a', label: 'Claude A', efforts: ['low', 'medium', 'high'] },
      { id: 'claude-b', label: 'Claude B' },
    ]);
    expect(sent[0]!.headers.get('x-api-key')).toBe('k');
    expect(sent[0]!.headers.get('authorization')).toBeNull();
  });

  it('keeps OpenAI chat models, newest first, with the levels each family has', async () => {
    const ids = [
      'gpt-5-mini',
      'gpt-6-luna',
      'gpt-6.3-astra',
      'gpt-6.3-astra-2026-12-01',
      'gpt-4o-audio-preview',
      'text-embedding-3-large',
      'gpt-4.1',
      'gpt-7-nova',
    ];
    const { doFetch } = answering([200, { data: ids.map((id, created) => ({ id, created })) }]);
    const models = await listProviderModels('openai', 'k', doFetch);
    expect(models.map((m) => [m.label, m.efforts?.join(' ')])).toEqual([
      ['GPT-7-Nova', undefined],
      ['GPT-4.1', undefined],
      ['GPT-6.3-Astra', 'low medium high xhigh max'],
      ['GPT-6-Luna', 'none low medium high xhigh max'],
      ['GPT-5-Mini', 'minimal low medium high'],
    ]);
  });

  it('keeps Gemini chat models and offers levels only to those that think', async () => {
    const gen = ['generateContent'];
    const { doFetch } = answering([
      200,
      {
        models: [
          {
            name: 'models/gemini-3.5-flash',
            displayName: 'Gemini 3.5 Flash',
            supportedGenerationMethods: gen,
            thinking: true,
          },
          {
            name: 'models/gemini-4-neon',
            displayName: 'Gemini 4 Neon',
            supportedGenerationMethods: gen,
            thinking: true,
          },
          { name: 'models/gemini-2.0-flash', supportedGenerationMethods: gen },
          { name: 'models/gemini-embedding-1', supportedGenerationMethods: ['embedContent'] },
          { name: 'models/gemini-3.5-flash-image', supportedGenerationMethods: gen },
          { name: 'models/gemini-3.5-transcribe', supportedGenerationMethods: gen },
        ],
      },
    ]);
    expect(await listProviderModels('gemini', 'k', doFetch)).toEqual([
      {
        id: 'gemini-4-neon',
        label: 'Gemini 4 Neon',
        efforts: ['low', 'medium', 'high', 'xhigh'],
        defaultEffort: 'medium',
      },
      {
        id: 'gemini-3.5-flash',
        label: 'Gemini 3.5 Flash',
        efforts: ['minimal', 'low', 'medium', 'high'],
        defaultEffort: 'medium',
      },
      { id: 'gemini-2.0-flash', label: 'gemini-2.0-flash' },
    ]);
  });

  it('checks an OpenRouter key before reading its public list', async () => {
    const tools = { supported_parameters: ['tools'] };
    const { doFetch, sent } = answering(
      [200, { data: {} }],
      [
        200,
        {
          data: [
            {
              id: 'a/b',
              name: 'A: B',
              ...tools,
              reasoning: { supported_efforts: ['high', 'none', 'low'], default_effort: 'high' },
            },
            { id: 'a/b:batch', name: 'A: B', ...tools },
            { id: 'a/no-tools', name: 'No tools', supported_parameters: [] },
          ],
        },
      ],
    );
    expect(await listProviderModels('openrouter', 'k', doFetch)).toEqual([
      { id: 'a/b', label: 'A: B', efforts: ['none', 'low', 'high'], defaultEffort: 'high' },
    ]);
    expect(sent.map((s) => s.url)).toEqual([
      'https://openrouter.ai/api/v1/key',
      'https://openrouter.ai/api/v1/models',
    ]);
  });

  it.each([
    ['anthropic', 401, { type: 'error', error: { type: 'authentication_error' } }],
    ['openai', 401, {}],
    ['gemini', 400, { error: { details: [{ reason: 'API_KEY_INVALID' }] } }],
    ['openrouter', 401, {}],
  ] as const)('says a bad %s key is a bad key', async (provider, status, body) => {
    const { doFetch } = answering([status, body]);
    await expect(listProviderModels(provider, 'k', doFetch)).rejects.toMatchObject({
      kind: 'auth',
    });
  });

  it('tells a provider that is down from a bad key', async () => {
    const down = () => Promise.reject(new TypeError('fetch failed'));
    await expect(listProviderModels('gemini', 'k', down)).rejects.toMatchObject({
      kind: 'network',
    });
    const { doFetch } = answering([200, { unexpected: true }]);
    await expect(listProviderModels('openai', 'k', doFetch)).rejects.toMatchObject({
      kind: 'server',
    });
  });
});
