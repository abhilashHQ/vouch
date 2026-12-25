import {
  PROVIDERS,
  type Config,
  type ModelCatalog,
  type ModelOption,
  type ProviderId,
} from './types';

/** What a composer has set for the next message. */
export type Pick = {
  provider: ProviderId;
  model?: string;
  effort?: string;
  fast?: boolean;
};

const EFFORTS: Record<string, { label: string; detail: string }> = {
  none: { label: 'None', detail: 'Answers straight away' },
  minimal: { label: 'Minimal', detail: 'Barely thinks first' },
  low: { label: 'Low', detail: 'Quick, for simple asks' },
  medium: { label: 'Medium', detail: 'Balances speed and depth' },
  high: { label: 'High', detail: 'For harder problems' },
  xhigh: { label: 'Extra high', detail: 'Longer thinking on hard problems' },
  max: { label: 'Max', detail: 'As deep as the model goes' },
  ultra: { label: 'Ultra', detail: 'Splits big jobs between helper agents' },
};

export const effortText = (effort: string) => EFFORTS[effort] ?? { label: effort, detail: '' };

const isProvider = (id: string | undefined): id is ProviderId => PROVIDERS.some((p) => p.id === id);

export const providerLabel = (id: ProviderId) => PROVIDERS.find((p) => p.id === id)!.label;

export function optionFor(pick: Pick | null, catalog: ModelCatalog): ModelOption | undefined {
  return pick ? catalog[pick.provider]?.find((m) => m.id === pick.model) : undefined;
}

export function pickFrom({ engine, provider, model, effort, fast }: Config): Pick | null {
  const id = engine === 'codex' ? 'codex' : provider;
  if (!isProvider(id)) return null;
  return {
    provider: id,
    ...(model ? { model } : {}),
    ...(effort ? { effort } : {}),
    ...(fast ? { fast } : {}),
  };
}

export const configFrom = ({ provider, ...rest }: Pick): Config => ({
  ...(provider === 'codex' ? { engine: 'codex' as const } : { provider }),
  ...rest,
});

/** Moves to another model, keeping the reasoning level and speed where it has them too. */
export function switchModel(from: Pick | null, provider: ProviderId, model: ModelOption): Pick {
  return {
    provider,
    model: model.id,
    ...(from?.effort && model.efforts?.includes(from.effort) ? { effort: from.effort } : {}),
    ...(from?.fast && model.fast ? { fast: true } : {}),
  };
}

/** The pick to open with: what was used last, or the first model there is. */
export function startingPick(last: Pick | null, catalog: ModelCatalog): Pick | null {
  if (last?.model) {
    const option = optionFor(last, catalog);
    return option ? switchModel(last, last.provider, option) : last;
  }
  const provider = last && catalog[last.provider]?.[0] ? last.provider : firstProvider(catalog);
  return provider ? switchModel(last, provider, catalog[provider]![0]!) : last;
}

const firstProvider = (catalog: ModelCatalog) => PROVIDERS.find((p) => catalog[p.id]?.[0])?.id;

/** "GPT-6.2-Sol, high, fast", for the line under a reply. */
export function describeModel(config: Config, catalog: ModelCatalog): string | null {
  const pick = pickFrom(config);
  const name =
    optionFor(pick, catalog)?.label ??
    config.model ??
    (pick ? providerLabel(pick.provider) : undefined);
  if (!name) return null;
  return [name, pick?.effort && effortText(pick.effort).label.toLowerCase(), pick?.fast && 'fast']
    .filter(Boolean)
    .join(', ');
}
