'use client';

import {
  ArrowUp,
  Bug,
  FlaskConical,
  GitBranch,
  Map as MapIcon,
  MessageCircle,
  ScanSearch,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { Suspense, use, useActionState, useEffect, useRef, useState } from 'react';
import { branchesAction, createSessionAction } from '@/app/actions';
import { ago } from '@/lib/format';
import { pickFrom, startingPick, type Pick } from '@/lib/models';
import type {
  FormState,
  GitHubAccount,
  InstalledRepo,
  ModelCatalog,
  RunMode,
  Settings,
} from '@/lib/types';
import { composer, send } from '@/lib/ui';
import { BrandLogo } from './brand-logo';
import { DEFAULT_MODE, ModePicker, useRememberedMode } from './mode-picker';
import { grow } from './composer';
import { ModelPicker } from './model-picker';
import { Picker } from './picker';

export type RepoList =
  { accounts: GitHubAccount[]; repos: InstalledRepo[]; installUrl: string } | { error: string };

/** The settings the last message went out with, and what there is to pick from. */
export type Models = { last: Settings; catalog: ModelCatalog };

const SUGGESTIONS: { Icon: LucideIcon; title: string; prompt: string }[] = [
  { Icon: MapIcon, title: 'Map the codebase', prompt: 'Explain how this codebase is structured' },
  { Icon: Bug, title: 'Fix a failing test', prompt: 'Find and fix the failing test' },
  { Icon: ScanSearch, title: 'Review for bugs', prompt: 'Review the code for bugs and edge cases' },
  {
    Icon: FlaskConical,
    title: 'Add missing tests',
    prompt: 'Add tests for the least tested module',
  },
];

const REPO_ICON = <BrandLogo name="github" size={14} className="mt-px" />;

const LAST_REPO = 'tarebox-repo';
const BY_URL = 'url:';
const GITHUB = /^(?:https:\/\/github\.com\/)?([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/;

/** A public repo pasted as a URL or owner/name, for repos the GitHub App isn't installed on. */
function byUrl(query: string): InstalledRepo | null {
  const m = GITHUB.exec(query);
  if (!m) return null;
  const [, owner, name] = m as unknown as [string, string, string];
  return {
    owner,
    name,
    fullName: `${owner}/${name}`,
    url: `https://github.com/${owner}/${name}`,
    private: false,
    defaultBranch: '',
    pushedAt: null,
  };
}
const NONE = '';

function RepoField({
  list,
  repo,
  onRepo,
  disabled,
}: {
  list: Promise<RepoList>;
  repo: InstalledRepo | null;
  onRepo: (repo: InstalledRepo | null) => void;
  disabled: boolean;
}) {
  const data = use(list);
  const repos = 'repos' in data ? data.repos : [];

  useEffect(() => {
    const last = localStorage.getItem(LAST_REPO);
    const found = last ? repos.find((r) => r.fullName === last) : undefined;
    if (found) onRepo(found);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  return (
    <Picker
      name="Repository"
      shape="field"
      side="bottom"
      label={repo?.fullName ?? 'No repo'}
      icon={repo ? REPO_ICON : <MessageCircle aria-hidden className="size-4" />}
      placeholder="Search, or paste a public repo URL"
      selected={repo?.fullName ?? NONE}
      disabled={disabled}
      items={[
        {
          id: NONE,
          label: 'No repo',
          detail: 'Just chat, nothing to read or change',
          icon: <MessageCircle aria-hidden className="size-4 text-faint" />,
        },
        ...repos.map((r) => ({
          id: r.fullName,
          label: r.fullName,
          detail: [r.private ? 'Private' : 'Public', r.pushedAt && `pushed ${ago(r.pushedAt)}`]
            .filter(Boolean)
            .join(', '),
          icon: REPO_ICON,
        })),
      ]}
      extra={(query) => {
        const typed = byUrl(query);
        return typed && !repos.some((r) => r.fullName === typed.fullName)
          ? {
              id: `${BY_URL}${query}`,
              label: typed.fullName,
              detail: "Public repo by URL. The GitHub App isn't on it.",
              icon: REPO_ICON,
            }
          : null;
      }}
      onSelect={(id) => {
        const next = id.startsWith(BY_URL)
          ? byUrl(id.slice(BY_URL.length))
          : (repos.find((r) => r.fullName === id) ?? null);
        if (next) localStorage.setItem(LAST_REPO, next.fullName);
        else localStorage.removeItem(LAST_REPO);
        onRepo(next);
      }}
      empty="No repo matches."
      footer={
        'error' in data ? (
          <span className="text-bad">{data.error}</span>
        ) : data.accounts.length === 0 ? (
          <Link href="/settings" className="text-muted hover:text-fg">
            Connect GitHub to see your repos
          </Link>
        ) : (
          <a
            href={data.installUrl}
            target="_blank"
            rel="noreferrer"
            className="text-muted hover:text-fg"
          >
            Add repos on GitHub
          </a>
        )
      }
    />
  );
}

function BranchField({
  repo,
  branch,
  onBranch,
  disabled,
}: {
  repo: InstalledRepo;
  branch: string;
  onBranch: (branch: string) => void;
  disabled: boolean;
}) {
  const [branches, setBranches] = useState<{ repo: string; names: string[]; error?: string }>();

  useEffect(() => {
    if (!repo.defaultBranch) return;
    let live = true;
    void branchesAction(repo.owner, repo.name).then((res) => {
      if (live) setBranches({ repo: repo.fullName, names: res.branches ?? [], ...res });
    });
    return () => {
      live = false;
    };
  }, [repo]);

  const loaded = !repo.defaultBranch
    ? { names: [] }
    : branches?.repo === repo.fullName
      ? branches
      : undefined;
  const names = loaded?.names.length
    ? loaded.names
    : repo.defaultBranch
      ? [repo.defaultBranch]
      : [];
  return (
    <Picker
      name="Branch"
      shape="field"
      side="bottom"
      label={branch || 'Default branch'}
      extra={(query) => ({ id: query, label: query, detail: 'Use this branch' })}
      icon={<GitBranch aria-hidden className="size-4" />}
      placeholder="Search branches"
      selected={branch}
      disabled={disabled}
      items={names.map((name) => ({
        id: name,
        label: name,
        ...(name === repo.defaultBranch ? { detail: 'Default' } : {}),
      }))}
      onSelect={onBranch}
      empty={loaded ? 'Type a branch name.' : 'Loading branches…'}
    />
  );
}

function RunFields({
  models,
  repo,
  mode,
  onMode,
  disabled,
}: {
  models: Promise<Models>;
  repo: boolean;
  mode: RunMode;
  onMode: (mode: RunMode) => void;
  disabled: boolean;
}) {
  const { last, catalog } = use(models);
  const [picked, setPicked] = useState<Pick>();
  const pick = picked ?? startingPick(pickFrom(last), catalog);
  return (
    <>
      {repo && (
        <ModePicker
          mode={mode}
          onChange={onMode}
          approvals={pick?.provider !== 'codex'}
          disabled={disabled}
          side="bottom"
        />
      )}
      <ModelPicker
        pick={pick}
        onPick={setPicked}
        catalog={catalog}
        repo={repo}
        disabled={disabled}
        side="bottom"
      />
    </>
  );
}

export function NewChatForm({
  repos,
  models,
}: {
  repos: Promise<RepoList>;
  models: Promise<Models>;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(createSessionAction, {});
  const [repo, setRepo] = useState<InstalledRepo | null>(null);
  const [mode, setMode] = useState<RunMode>(DEFAULT_MODE);
  useRememberedMode(setMode);
  const [branch, setBranch] = useState('');
  const message = useRef<HTMLTextAreaElement>(null);

  const pickRepo = (next: InstalledRepo | null) => {
    setRepo(next);
    setBranch(next?.defaultBranch ?? '');
  };

  return (
    <form action={action} className="grid grid-cols-1 gap-6">
      <input type="hidden" name="repoUrl" value={repo?.url ?? ''} />
      <input type="hidden" name="baseRef" value={repo ? branch : ''} />
      <div className={composer.box}>
        <textarea
          ref={message}
          name="message"
          rows={3}
          data-bare
          aria-label="Describe a job"
          placeholder={repo ? "Describe the job like you'd tell a teammate" : 'Ask anything'}
          defaultValue={state.fields?.message}
          required
          onInput={(e) => grow(e.currentTarget)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
          className={`${composer.input} min-h-24 text-base leading-6`}
        />
        {state.error && (
          <p role="alert" className="px-4 pt-1 text-xs text-bad">
            {state.error}
          </p>
        )}
        <div className="flex min-h-11 flex-wrap items-center gap-1 p-2">
          <Suspense fallback={<span className="flex-1" />}>
            <RunFields
              models={models}
              repo={repo !== null}
              mode={mode}
              onMode={setMode}
              disabled={pending}
            />
          </Suspense>
          <button disabled={pending} className={send} aria-label="Start" title="Start (Enter)">
            <ArrowUp aria-hidden className="size-4" />
          </button>
        </div>
        <div className="grid grid-cols-1 border-t border-line max-sm:[&>:last-child_[aria-haspopup]]:rounded-b-[11px] sm:grid-cols-2 sm:[&>:first-child_[aria-haspopup]]:rounded-bl-[11px] sm:[&>:nth-child(2)_[aria-haspopup]]:rounded-br-[11px]">
          <Suspense
            fallback={
              <p className="grid h-16 content-center gap-1 px-4 text-xs text-muted">
                Repository <span className="text-[13px] leading-5">Loading repos</span>
              </p>
            }
          >
            <RepoField list={repos} repo={repo} onRepo={pickRepo} disabled={pending} />
          </Suspense>
          {repo && (
            <div className="border-line max-sm:border-t sm:border-l">
              <BranchField repo={repo} branch={branch} onBranch={setBranch} disabled={pending} />
            </div>
          )}
        </div>
      </div>
      {repo && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {SUGGESTIONS.map(({ Icon, title, prompt: text }) => (
            <button
              key={title}
              type="button"
              onClick={() => {
                if (!message.current) return;
                message.current.value = text;
                message.current.focus();
                grow(message.current);
              }}
              className="grid min-h-18 grid-cols-[32px_minmax(0,1fr)] content-center gap-x-3 rounded-xl border border-line-strong bg-surface px-4 py-3.5 text-left text-[13px] leading-5 hover:border-brand-line hover:bg-brand-soft"
            >
              <span className="row-span-2 grid size-8 place-items-center rounded-lg bg-brand-soft text-brand-line">
                <Icon aria-hidden className="size-4" />
              </span>
              <span className="font-medium">{title}</span>
              <span className="text-muted">{text}</span>
            </button>
          ))}
        </div>
      )}
    </form>
  );
}
