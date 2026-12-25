import type OpenAI from 'openai';
import { describe, expect, it } from 'vitest';
import { createOpenAIProvider, toResponsesInput } from '../../src/providers/openai.ts';

const reasoning = { type: 'reasoning', id: 'rs_1', summary: [], encrypted_content: 'enc' };
const usage = {
  input_tokens: 100,
  output_tokens: 20,
  input_tokens_details: { cached_tokens: 40 },
};

function provider(...events: unknown[]) {
  let sent: Record<string, unknown> = {};
  let options: { timeout?: number } = {};
  const create = (body: Record<string, unknown>, opts: { timeout?: number }) => {
    sent = body;
    options = opts;
    // eslint-disable-next-line @typescript-eslint/require-await
    return (async function* () {
      yield* events;
    })();
  };
  const client = { responses: { create } } as unknown as OpenAI;
  return {
    llm: createOpenAIProvider({ model: 'gpt-x', apiKey: 'k', client }),
    sent: () => sent,
    options: () => options,
  };
}

const ask = { system: 'sys', messages: [{ role: 'user' as const, content: [] }] };

describe('the OpenAI Responses provider', () => {
  it('streams text and returns reasoning, calls and usage', async () => {
    const output = [
      reasoning,
      { type: 'message', phase: 'commentary', content: [{ type: 'output_text', text: 'Look' }] },
      { type: 'function_call', call_id: 'c1', name: 'view', arguments: '{"path":"a"}' },
      { type: 'function_call', call_id: 'c2', name: 'view', arguments: '{oops' },
    ];
    const { llm, sent, options } = provider(
      { type: 'response.output_text.delta', delta: 'Lo' },
      { type: 'response.output_text.delta', delta: 'ok' },
      { type: 'response.completed', response: { model: 'gpt-x-1', output, usage } },
    );
    const text: string[] = [];
    const res = await llm.complete({
      ...ask,
      effort: 'high',
      tools: [{ name: 'view', description: 'd', inputSchema: { type: 'object' } }],
      onText: (e) => text.push(e.type === 'text' ? e.text : '|'),
    });
    expect(text.join('')).toBe('Look');
    expect(res).toMatchObject({
      stopReason: 'tool_use',
      model: 'gpt-x-1',
      usage: { inputTokens: 60, outputTokens: 20, cacheReadTokens: 40 },
      content: [
        { type: 'opaque', provider: 'openai', data: reasoning },
        { type: 'text', text: 'Look', phase: 'commentary' },
        { type: 'tool_call', id: 'c1', name: 'view', input: { path: 'a' } },
        { type: 'tool_call', id: 'c2', inputError: expect.stringContaining('{oops') as string },
      ],
    });
    expect(sent()).toMatchObject({
      instructions: 'sys',
      store: false,
      reasoning: { effort: 'high' },
      max_output_tokens: 32_000,
      tools: [{ type: 'function', name: 'view', strict: false }],
    });
    expect(options().timeout).toBe(600_000);

    expect(
      toResponsesInput([
        {
          role: 'assistant',
          content: [...res.content, { type: 'opaque', provider: 'x', data: 1 }],
        },
        {
          role: 'user',
          content: [{ type: 'tool_result', callId: 'c1', content: 'no', isError: true }],
        },
      ]),
    ).toEqual([
      reasoning,
      { role: 'assistant', content: 'Look', phase: 'commentary' },
      { type: 'function_call', call_id: 'c1', name: 'view', arguments: '{"path":"a"}' },
      { type: 'function_call', call_id: 'c2', name: 'view', arguments: '{}' },
      { type: 'function_call_output', call_id: 'c1', output: 'error: no' },
    ]);
  });

  it('leaves reasoning out when no level was picked', async () => {
    const { llm, sent } = provider({
      type: 'response.incomplete',
      response: {
        model: 'm',
        output: [],
        usage,
        incomplete_details: { reason: 'max_output_tokens' },
      },
    });
    expect((await llm.complete(ask)).stopReason).toBe('max_tokens');
    expect(sent()).not.toHaveProperty('reasoning');
  });

  it('turns failures inside the stream into errors worth retrying', async () => {
    const limited = provider({
      type: 'response.failed',
      response: { error: { code: 'rate_limit_exceeded', message: 'slow down' } },
    });
    await expect(limited.llm.complete(ask)).rejects.toMatchObject({ kind: 'rate_limit' });
    await expect(provider().llm.complete(ask)).rejects.toMatchObject({ kind: 'server' });
  });
});
