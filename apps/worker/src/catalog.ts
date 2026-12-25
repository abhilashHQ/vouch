import { publishModels, withdrawModels, type Db } from '@tarebox/db';
import { createSandbox, type SandboxOptions } from '@tarebox/sandbox';
import { listCodexModels, type CodexAuth } from './codex.ts';

const REFRESH_MS = 6 * 60 * 60_000;

export type CatalogDeps = {
  db: Db;
  /** Null when this worker has no ChatGPT login. */
  codexAuth: CodexAuth | null;
  sandbox: Pick<SandboxOptions, 'image' | 'runtime' | 'owner'>;
  log: (line: string) => void;
  codexModels?: typeof listCodexModels;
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

/**
 * Lists again every few hours, but not beside a turn: Codex rotates the login's refresh token, and
 * two copies refreshing at once can leave it signed out.
 */
export function keepCatalogFresh(deps: CatalogDeps, busy: () => number): () => void {
  const timer = setInterval(() => {
    if (busy() === 0) void refreshCodexModels(deps);
  }, REFRESH_MS);
  return () => clearInterval(timer);
}
