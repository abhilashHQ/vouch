import { publishModels, withdrawModels, type Db } from '@tarebox/db';
import { isPriced, type LaneConfig, type PriceTable } from '@tarebox/gateway-core';
import { KEYED_PROVIDERS, listProviderModels } from '@tarebox/llm';

const REFRESH_MS = 6 * 60 * 60_000;

export type CatalogDeps = {
  db: Db;
  lanes: readonly LaneConfig[];
  prices: PriceTable;
  env: NodeJS.ProcessEnv;
  log: (line: string) => void;
  list?: typeof listProviderModels;
};

/**
 * Lists what the shared lanes can run: the models each key has that the lane serves and the price
 * table covers, since a call for any other is refused. A failed look keeps the last list.
 */
export async function refreshLaneModels(deps: CatalogDeps): Promise<void> {
  const list = deps.list ?? listProviderModels;
  await Promise.all(
    KEYED_PROVIDERS.map(async (provider) => {
      const lanes = deps.lanes.filter((l) => l.provider === provider);
      const key = lanes[0]?.keyEnv && deps.env[lanes[0].keyEnv];
      try {
        if (!key) return await withdrawModels(deps.db, provider);
        const models = (await list(provider, key)).filter(
          (m) =>
            isPriced(deps.prices, `${provider}/${m.id}`) &&
            lanes.some((l) => !l.models || l.models.includes(m.id)),
        );
        await publishModels(deps.db, provider, models);
        deps.log(`models: ${models.length} on the ${provider} lanes`);
      } catch (err) {
        deps.log(
          `models: listing ${provider} failed: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }),
  );
}

export function keepLaneModelsFresh(deps: CatalogDeps): () => void {
  void refreshLaneModels(deps);
  const timer = setInterval(() => void refreshLaneModels(deps), REFRESH_MS);
  timer.unref();
  return () => clearInterval(timer);
}
