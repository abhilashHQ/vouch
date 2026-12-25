'use client';

import { Brain, Cpu, FastForward } from 'lucide-react';
import Link from 'next/link';
import {
  configFrom,
  effortText,
  optionFor,
  providerLabel,
  switchModel,
  type Pick,
} from '@/lib/models';
import { PROVIDERS, type Config, type ModelCatalog, type ProviderId } from '@/lib/types';
import { BrandLogo } from './brand-logo';
import { Picker } from './picker';

const keyOf = (provider: ProviderId, model: string) => `${provider}:${model}`;

/** Model, reasoning and speed for the next message, posted together as `config`. */
export function ModelPicker({
  pick,
  onPick,
  catalog,
  extra,
  disabled,
  side,
}: {
  pick: Pick | null;
  onPick: (pick: Pick) => void;
  catalog: ModelCatalog;
  /** Settings the chat already has that aren't picked here. */
  extra?: Config;
  disabled?: boolean;
  side?: 'top' | 'bottom';
}) {
  const option = optionFor(pick, catalog);
  const items = PROVIDERS.flatMap(({ id, label }) =>
    (catalog[id] ?? []).map((model) => ({
      id: keyOf(id, model.id),
      label: model.label,
      group: label,
      icon: <BrandLogo name={id} size={16} />,
      pick: () => switchModel(pick, id, model),
    })),
  );
  const shared = { align: 'right', ...(side ? { side } : {}), disabled } as const;
  const effort = pick?.effort ?? option?.defaultEffort;

  return (
    <div className="ml-auto flex min-w-0 items-center gap-1">
      {pick && (
        <input
          type="hidden"
          name="config"
          value={JSON.stringify({ ...extra, ...configFrom(pick) })}
        />
      )}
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
          if (found) onPick(found.pick());
        }}
        empty={
          items.length === 0
            ? 'No models yet. They show up once a worker starts.'
            : 'No model matches.'
        }
        footer={
          <Link href="/settings" className="text-muted hover:text-fg">
            Manage providers in settings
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
    </div>
  );
}
