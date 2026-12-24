import Link from 'next/link';
import { PROVIDERS, type ProviderId } from '@/lib/types';
import { BrandLogo } from './brand-logo';

type Config = { engine?: 'tarebox' | 'codex'; provider?: string; model?: string };

/** The model in use, as a link to the one place it can be changed. */
export function ModelLink({ config }: { config: Config }) {
  const id = config.engine === 'codex' ? 'codex' : config.provider;
  const provider = PROVIDERS.find((p) => p.id === id);
  return (
    <Link
      href="/settings"
      title="Change it for new chats in settings"
      className="ml-auto flex h-7 min-w-0 items-center gap-1.5 rounded-md px-2 text-[13px] font-medium text-muted hover:bg-hover hover:text-fg"
    >
      {provider && (
        <BrandLogo name={provider.id satisfies ProviderId} size={14} className="text-fg" />
      )}
      <span className="truncate">{config.model ?? provider?.label ?? 'Default model'}</span>
    </Link>
  );
}
