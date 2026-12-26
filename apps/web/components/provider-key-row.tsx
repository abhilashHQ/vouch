'use client';

import { useActionState, useState } from 'react';
import { removeProviderKeyAction, saveProviderKeyAction } from '@/app/actions';
import type { FormState, KeyedProviderId } from '@/lib/types';
import { button, field } from '@/lib/ui';
import { BrandLogo } from './brand-logo';

export function ProviderKeyRow({
  provider,
  label,
  last4,
  models,
  keyPage,
  canSave,
}: {
  provider: KeyedProviderId;
  label: string;
  last4: string | undefined;
  models: number;
  /** Where the provider hands out keys. */
  keyPage: string;
  canSave: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [saved, save, saving] = useActionState<FormState, FormData>(async (prev, form) => {
    const next = await saveProviderKeyAction(provider, prev, form);
    if (next.sent) setEditing(false);
    return next;
  }, {});
  const [removed, remove, removing] = useActionState<FormState>(
    () => removeProviderKeyAction(provider),
    {},
  );
  const count = `${models} ${models === 1 ? 'model' : 'models'}`;
  const status = last4
    ? `Key ending in ${last4}, ${count}`
    : models > 0
      ? `On the server's key, ${count}`
      : 'No key';
  const error = editing ? saved.error : removed.error;

  return (
    <li className="border-t border-line px-4 first:border-t-0">
      <div className="flex min-h-12 flex-wrap items-center gap-2 py-2">
        <BrandLogo name={provider} size={16} />
        <span className="font-medium">{label}</span>
        <span className="mr-auto text-xs text-muted">{status}</span>
        {canSave && !editing && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            aria-label={`${last4 ? 'Replace' : 'Add'} the ${label} key`}
            className={button('secondary', 'sm')}
          >
            {last4 ? 'Replace' : 'Add key'}
          </button>
        )}
        {last4 && !editing && (
          <form action={remove}>
            <button
              disabled={removing}
              aria-label={`Remove the ${label} key`}
              className={button('secondary', 'sm')}
            >
              {removing ? 'Removing' : 'Remove'}
            </button>
          </form>
        )}
      </div>
      {editing && (
        <form action={save} className="grid gap-2 pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <input
              name="apiKey"
              type="password"
              autoFocus
              required
              autoComplete="off"
              spellCheck={false}
              aria-label={`${label} API key`}
              placeholder="Paste your API key"
              disabled={saving}
              className={`${field} min-w-48 flex-1`}
            />
            <button disabled={saving} className={button('brand')}>
              {saving ? 'Checking the key' : 'Save key'}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => setEditing(false)}
              className={button('secondary')}
            >
              Cancel
            </button>
          </div>
          <a
            href={keyPage}
            target="_blank"
            rel="noreferrer"
            className="w-fit text-xs text-muted hover:text-fg"
          >
            Get a key from {label}
          </a>
        </form>
      )}
      {error && (
        <p role="alert" className="pb-3 text-xs text-bad">
          {error}
        </p>
      )}
    </li>
  );
}
