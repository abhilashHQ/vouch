import { listModels, listProviderKeys } from '@/lib/api';
import { APP_NAME } from '@/lib/brand';
import { PROVIDERS, type KeyedProviderId } from '@/lib/types';
import { panel } from '@/lib/ui';
import { ProviderKeyRow } from './provider-key-row';

const KEY_PAGES: Record<KeyedProviderId, string> = {
  anthropic: 'https://platform.claude.com/settings/keys',
  openai: 'https://platform.openai.com/api-keys',
  gemini: 'https://aistudio.google.com/apikey',
  openrouter: 'https://openrouter.ai/settings/keys',
};

export async function ProviderKeys() {
  const [res, models] = await Promise.all([listProviderKeys(), listModels()]);
  if (!res.ok) {
    return (
      <p role="alert" className="text-bad">
        {res.body.message ?? `Can't load your keys (${res.status}).`}
      </p>
    );
  }
  const { keys, canSave } = res.data;
  const catalog = models.ok ? models.data.models : {};
  return (
    <>
      <p className="-mt-3 text-muted">
        A key adds that provider&apos;s models to the menu in every chat. {APP_NAME} stores it
        encrypted, and the provider bills you for what you use.
      </p>
      <ul className={panel}>
        {PROVIDERS.map(
          ({ id, label }) =>
            id !== 'codex' && (
              <ProviderKeyRow
                key={id}
                provider={id}
                label={label}
                last4={keys.find((k) => k.provider === id)?.last4}
                models={catalog[id]?.length ?? 0}
                keyPage={KEY_PAGES[id]}
                canSave={canSave}
              />
            ),
        )}
      </ul>
      {!canSave && (
        <p className="text-muted">
          Saving keys is off until <code className="font-mono text-xs">KEY_ENCRYPTION_SECRET</code>{' '}
          is set on the API.
        </p>
      )}
    </>
  );
}
