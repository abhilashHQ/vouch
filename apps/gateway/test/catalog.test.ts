import { listModels, publishModels } from '@tarebox/db';
import { testDb } from '@tarebox/db/testing';
import { parseLanes } from '@tarebox/gateway-core';
import { LLMError } from '@tarebox/llm';
import { expect, it } from 'vitest';
import { refreshLaneModels } from '../src/catalog.ts';

const rate = { input: 1, output: 1, cacheRead: 0, cacheWrite: 0 };
const option = (id: string) => ({ id, label: id });

it('lists what the lanes serve and the price table covers', async () => {
  const db = await testDb();
  await publishModels(db, 'anthropic', [option('gone')]);
  await publishModels(db, 'gemini', [option('kept')]);
  const lines: string[] = [];
  await refreshLaneModels({
    db,
    lanes: parseLanes(
      JSON.stringify([
        { provider: 'openai', keyEnv: 'OA', ceiling: 1, models: ['a', 'unpriced'] },
        { provider: 'gemini', keyEnv: 'GM', ceiling: 1 },
      ]),
      1,
    ),
    prices: { version: 'test', models: { 'openai/a': rate, 'openai/b': rate } },
    env: { OA: 'k1', GM: 'k2' },
    log: (line) => lines.push(line),
    list: (provider, key) =>
      provider === 'openai' && key === 'k1'
        ? Promise.resolve([option('a'), option('b'), option('unpriced')])
        : Promise.reject(new LLMError({ kind: 'network', provider, message: 'down' })),
  });
  expect(await listModels(db)).toEqual({ openai: [option('a')], gemini: [option('kept')] });
  expect(lines).toContain('models: listing gemini failed: down');
});
