import type { Db, KeyBox } from '@tarebox/db';
import type { GitHubApp } from '@tarebox/github';
import type { KeyedProvider, LLMProvider, LLMScope, ModelOption } from '@tarebox/llm';
import type { LiveEntry, PublishJobData } from '@tarebox/queue';

export type LiveReader = {
  read: (runId: string, after: string, blockMs: number) => Promise<LiveEntry[]>;
  close: () => void;
};

export type AppDeps = {
  db: Db;
  enqueuePublish: (job: PublishJobData) => Promise<void>;
  createLLM?: (config: Record<string, unknown>, scope: LLMScope) => LLMProvider;
  /** Seals saved provider keys. Without it none can be saved. */
  keyBox?: KeyBox;
  /** Asks a provider what a key can run, which also says whether the key works. */
  providerModels?: (provider: KeyedProvider, apiKey: string) => Promise<ModelOption[]>;
  github?: Pick<
    GitHubApp,
    | 'accounts'
    | 'approvedAccounts'
    | 'authorizeUrl'
    | 'canConnect'
    | 'installUrl'
    | 'listBranches'
    | 'listRepos'
  >;
  ready: () => Promise<Record<string, boolean>>;
  live: () => LiveReader;
  liveBlockMs?: number;
};
