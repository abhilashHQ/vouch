import { publishModels, withdrawModels, type Db } from '@tarebox/db';
import { createSandbox, type SandboxOptions } from '@tarebox/sandbox';
import {
  KEYED_PROVIDERS,
  keyFromEnv,
  listProviderModels,
  loadGatewayConfig,
  type ModelOption,
} from '@tarebox/llm';
import { listCodexModels, type CodexAuth } from './codex.ts';

const REFRESH_MS = 6 * 60 * 60_000;

export type CatalogDeps = {
  db: Db;
  /** Null when this worker has no ChatGPT login. */
  codexAuth: CodexAuth | null;
  sandbox: Pick<SandboxOptions, 'image' | 'runtime' | 'owner'>;
  log: (line: string) => void;
  codexModels?: typeof listCodexModels;
  env: NodeJS.ProcessEnv;
  apiModels?: typeof listProviderModels;
};

/** Lists what this worker's ChatGPT login can run. A failed look keeps the last list. */
export async function refreshCodexModels(deps: CatalogDeps): Promise<void> {
  if (!deps.codexAuth) return withdrawModels(deps.db, 'codex');
  try {
    const box = await createSandbox({ ...deps.sandbox, network: 'bridge' });
    try {
      const models = await (deps.codexModels ?? listCodexModels)(box, deps.codexAuth);
      if (models.length === 0) throw new Error('Codex listed none');
      await publishModels(deps.db, 'codex', models);
      deps.log(`models: ${models.length} from the ChatGPT login`);
    } finally {
      await box.destroy();
    }
  } catch (err) {
    deps.log(`models: listing failed: ${err instanceof Error ? err.message : String(err)}`);
  }
}

/** LLM_MODEL first, so a chat that picks nothing opens on it. */
const preferred = (models: ModelOption[], id: string | undefined) => [
  ...models.filter((m) => m.id === id),
  ...models.filter((m) => m.id !== id),
];

/** Lists what this worker's own API keys can run. With a gateway, the gateway lists its lanes. */
export async function refreshApiModels(deps: CatalogDeps): Promise<void> {
  const { env } = deps;
  if (loadGatewayConfig(env)) return;
  const list = deps.apiModels ?? listProviderModels;
  await Promise.all(
    KEYED_PROVIDERS.map(async (provider) => {
      const key = keyFromEnv(provider, env);
      try {
        if (!key) return await withdrawModels(deps.db, provider);
        const models = await list(provider, key);
        const first = provider === env.LLM_PROVIDER ? env.LLM_MODEL : undefined;
        await publishModels(deps.db, provider, preferred(models, first));
        deps.log(`models: ${models.length} from the ${provider} key`);
      } catch (err) {
        deps.log(
          `models: listing ${provider} failed: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }),
  );
}

/**
 * Lists again every few hours, Codex's only between turns: it rotates the login's refresh token, and
 * two copies refreshing at once can leave it signed out.
 */
export function keepCatalogFresh(deps: CatalogDeps, busy: () => number): () => void {
  const timer = setInterval(() => {
    void refreshApiModels(deps);
    if (busy() === 0) void refreshCodexModels(deps);
  }, REFRESH_MS);
  return () => clearInterval(timer);
}
