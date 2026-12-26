'use client';

import { Brain, Cpu, FastForward, Gauge } from 'lucide-react';
import Link from 'next/link';
import {
  configFrom,
  effortText,
  LIMITS,
  optionFor,
  providerLabel,
  switchModel,
  type Pick,
} from '@/lib/models';
import { PROVIDERS, type ModelCatalog, type ProviderId } from '@/lib/types';
import { BrandLogo } from './brand-logo';
import { Picker, type PickerItem } from './picker';

const keyOf = (provider: ProviderId, model: string) => `${provider}:${model}`;

const tokenLabel = (n: number) => `${n >= 1_000_000 ? `${n / 1_000_000}M` : `${n / 1000}k`} tokens`;

const LIMIT_ITEMS: PickerItem[] = [
  ...LIMITS.maxSteps.choices.map((n) => ({
    id: `maxSteps:${n}`,
    label: `${n} steps`,
    group: 'Most steps per message',
  })),
  ...LIMITS.tokenBudget.choices.map((n) => ({
    id: `tokenBudget:${n}`,
    label: tokenLabel(n),
    group: 'Most tokens per message',
  })),
];

/** Model, reasoning, speed and limits for the next message, posted together as `config`. */
export function ModelPicker({
  pick,
  onPick,
  catalog,
  repo,
  disabled,
  side,
}: {
  pick: Pick | null;
  onPick: (pick: Pick) => void;
  catalog: ModelCatalog;
  /** A chat with no repo answers in one step, so there's nothing to limit. */
  repo: boolean;
  disabled?: boolean;
  side?: 'top' | 'bottom';
}) {
  const option = optionFor(pick, catalog);
  const items = PROVIDERS.flatMap(({ id, label }): (PickerItem & { pick?: () => Pick })[] => {
    const shared = { group: label, icon: <BrandLogo name={id} size={16} /> };
    const models = catalog[id] ?? [];
    if (models.length === 0) {
      const why = id === 'codex' ? 'No worker is signed in' : 'No API key yet';
      return [{ ...shared, id, label: why, disabled: true }];
    }
    return models.map((model) => ({
      ...shared,
      id: keyOf(id, model.id),
      label: model.label,
      pick: () => switchModel(pick, id, model),
    }));
  });
  const shared = { align: 'right', ...(side ? { side } : {}), disabled } as const;
  const steps = pick?.maxSteps ?? LIMITS.maxSteps.standard;
  const tokens = pick?.tokenBudget ?? LIMITS.tokenBudget.standard;
  const effort = pick?.effort ?? option?.defaultEffort;

  return (
    <div className="flex min-w-0 flex-1 items-center gap-1 sm:justify-end">
      {pick && <input type="hidden" name="config" value={JSON.stringify(configFrom(pick))} />}
      <Picker
        name="Model"
        label={option?.label ?? pick?.model ?? (pick ? providerLabel(pick.provider) : 'Default')}
        icon={
          pick ? (
            <BrandLogo name={pick.provider} size={14} />
          ) : (
            <Cpu aria-hidden className="size-4" />
          )
        }
        placeholder="Search models"
        selected={pick?.model ? keyOf(pick.provider, pick.model) : ''}
        items={items}
        onSelect={(id) => {
          const found = items.find((i) => i.id === id);
          if (found?.pick) onPick(found.pick());
        }}
        empty="No model matches."
        footer={
          <Link href="/settings" className="text-muted hover:text-fg">
            Add or change API keys in settings
          </Link>
        }
        {...shared}
      />
      {pick && option?.efforts && (
        <Picker
          name="Reasoning"
          label={effort ? effortText(effort).label : 'Default'}
          icon={<Brain aria-hidden className="size-4" />}
          searchable={false}
          selected={effort ?? ''}
          items={option.efforts.map((id) => {
            const { label, detail } = effortText(id);
            const standard = id === option.defaultEffort;
            return { id, label, detail: standard ? `${detail}. The default.` : detail };
          })}
          onSelect={(id) => onPick({ ...pick, effort: id })}
          {...shared}
        />
      )}
      {pick && option?.fast && (
        <button
          type="button"
          disabled={disabled}
          aria-pressed={pick.fast === true}
          aria-label="Fast mode"
          title="Fast mode: quicker replies, and it uses up your limits sooner"
          onClick={() => {
            const { fast, ...rest } = pick;
            onPick(fast ? rest : { ...rest, fast: true });
          }}
          className="grid size-7 shrink-0 place-items-center rounded-md text-muted hover:bg-hover hover:text-fg disabled:opacity-60 aria-pressed:bg-brand-soft aria-pressed:text-brand-line"
        >
          <FastForward aria-hidden className="size-4" />
        </button>
      )}
      {pick && repo && pick.provider !== 'codex' && (
        <Picker
          name="Limits"
          label={`${steps} steps, ${tokenLabel(tokens)}`}
          icon={<Gauge aria-hidden className="size-4" />}
          compact
          searchable={false}
          selected={[`maxSteps:${steps}`, `tokenBudget:${tokens}`]}
          items={LIMIT_ITEMS}
          onSelect={(id) => {
            const [limit, value] = id.split(':') as [keyof typeof LIMITS, string];
            onPick({ ...pick, [limit]: Number(value) });
          }}
          {...shared}
        />
      )}
    </div>
  );
}
