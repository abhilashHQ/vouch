import { listModels, publishModels } from '@tarebox/db';
import { testDb } from '@tarebox/db/testing';
import { LLMError } from '@tarebox/llm';
import { expect, it } from 'vitest';
import { refreshApiModels, type CatalogDeps } from '../src/catalog.ts';

const option = (id: string) => ({ id, label: id });

it("lists the worker's own keys with LLM_MODEL first, and leaves a gateway's lists alone", async () => {
  const db = await testDb();
  await publishModels(db, 'openai', [option('gone')]);
  await publishModels(db, 'anthropic', [option('kept')]);
  const deps: CatalogDeps = {
    db,
    codexAuth: null,
    sandbox: { image: 'x', owner: 'w' },
    env: { LLM_PROVIDER: 'gemini', LLM_MODEL: 'b', GEMINI_API_KEY: 'g', ANTHROPIC_API_KEY: 'a' },
    log: () => {},
    apiModels: (provider) =>
      provider === 'gemini'
        ? Promise.resolve([option('a'), option('b')])
        : Promise.reject(new LLMError({ kind: 'network', provider, message: 'down' })),
  };
  await refreshApiModels(deps);
  const listed = { gemini: [option('b'), option('a')], anthropic: [option('kept')] };
  expect(await listModels(db)).toEqual(listed);
  await refreshApiModels({ ...deps, env: { GATEWAY_URLS: 'http://gw:3002', GATEWAY_TOKEN: 't' } });
  expect(await listModels(db)).toEqual(listed);
});
