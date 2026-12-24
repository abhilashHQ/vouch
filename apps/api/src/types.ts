import type { Db } from '@tarebox/db';
import type { GitHubApp } from '@tarebox/github';
import type { LLMProvider, LLMScope } from '@tarebox/llm';
import type { LiveEntry, PublishJobData } from '@tarebox/queue';

export type LiveReader = {
  read: (runId: string, after: string, blockMs: number) => Promise<LiveEntry[]>;
  close: () => void;
};

export type AppDeps = {
  db: Db;
  enqueuePublish: (job: PublishJobData) => Promise<void>;
  createLLM?: (config: Record<string, unknown>, scope: LLMScope) => LLMProvider;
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
