'use client';

import { Cpu } from 'lucide-react';
import { useActionState } from 'react';
import { saveSettingsAction } from '@/app/actions';
import { PROVIDERS, type FormState, type Settings } from '@/lib/types';
import { button, field } from '@/lib/ui';
import { BrandLogo } from './brand-logo';

const TILES = [{ id: '', label: 'Worker default' }, ...PROVIDERS] as const;

export function SettingsForm({ settings }: { settings: Settings }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveSettingsAction, {});
  const provider = state.fields?.provider ?? settings.provider ?? '';
  const model = state.fields?.model ?? settings.model ?? '';

  return (
    <form action={action} key={state.sent} className="grid grid-cols-1 gap-4">
      <fieldset className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <legend className="sr-only">Provider</legend>
        {TILES.map(({ id, label }) => (
          <label
            key={id}
            className="relative flex h-28 cursor-pointer flex-col rounded-xl border border-line-strong bg-surface p-4 hover:bg-hover has-checked:border-brand-line has-checked:bg-brand-soft has-checked:ring-1 has-checked:ring-brand-line has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-line"
          >
            <input
              type="radio"
              name="provider"
              value={id}
              defaultChecked={id === provider}
              data-bare
              className="absolute inset-0 cursor-pointer appearance-none outline-none"
            />
            {id ? <BrandLogo name={id} size={24} /> : <Cpu aria-hidden className="size-6" />}
            <span className="mt-auto truncate font-medium">{label}</span>
            <span className="text-xs text-muted">
              {id === 'codex'
                ? 'Plan and Auto only'
                : id
                  ? 'All four modes'
                  : 'Whatever the worker is set to'}
            </span>
          </label>
        ))}
      </fieldset>
      <div className="grid gap-1">
        <label htmlFor="model" className="text-xs text-muted">
          Model
        </label>
        <input
          id="model"
          name="model"
          placeholder="Provider default"
          autoComplete="off"
          spellCheck={false}
          defaultValue={model}
          className={field}
        />
      </div>
      <div className="flex min-h-8 items-center gap-3">
        <button disabled={pending} className={button('brand')}>
          Save
        </button>
        <span role="status" className={`text-xs ${state.error ? 'text-bad' : 'text-muted'}`}>
          {state.error ?? (state.sent ? 'Saved' : '')}
        </span>
      </div>
    </form>
  );
}
