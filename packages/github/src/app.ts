import { appJwt } from './jwt.ts';
import type { RepoRef } from './repo.ts';

export type GitHubAppConfig = {
  appId: string;
  privateKey: string;
  /** Needed only to connect accounts from the web app. */
  clientSecret?: string;
  apiUrl?: string;
  webUrl?: string;
  fetch?: typeof fetch;
  now?: () => number;
};

export type InstallationToken = { token: string; expiresAt: number };

export type Identity = { name: string; email: string };

export type PullRequest = { number: number; url: string };

export type InstalledRepo = {
  owner: string;
  name: string;
  fullName: string;
  url: string;
  private: boolean;
  defaultBranch: string;
  pushedAt: string | null;
};

export type Account = {
  id: number;
  login: string | null;
  status: 'active' | 'suspended' | 'removed';
  manageUrl: string | null;
};

export type Approval = { code: string; redirectUri: string; codeVerifier: string };

export type ApprovedAccounts = {
  accounts: { id: number; login: string }[];
  /** Organizations the person can reach through the App. Membership doesn't prove they run them. */
  organizations: string[];
};

type InstallationPayload = {
  id: number;
  html_url: string;
  suspended_at: string | null;
  account: { id: number; login: string; type: string };
};

type RepoPayload = {
  name: string;
  full_name: string;
  html_url: string;
  private: boolean;
  default_branch: string;
  pushed_at: string | null;
  owner: { login: string };
};

const PAGE = 100;

export type NewPullRequest = { head: string; base: string; title: string; body: string };

export class GitHubError extends Error {
  override name = 'GitHubError';
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export class NotInstalledError extends GitHubError {
  override name = 'NotInstalledError';
}

const REFRESH_BEFORE_MS = 5 * 60_000;
const PERMISSIONS = { contents: 'write', pull_requests: 'write' };

export function githubApp(config: GitHubAppConfig) {
  const api = config.apiUrl ?? 'https://api.github.com';
  const web = config.webUrl ?? 'https://github.com';
  const http = config.fetch ?? fetch;
  const now = config.now ?? Date.now;
  const tokens = new Map<string, InstallationToken>();
  let bot: Promise<Identity> | undefined;
  let clientId: string | undefined;

  async function call<T>(
    method: string,
    path: string,
    auth: string | null,
    body?: unknown,
  ): Promise<T> {
    const res = await http(`${api}${path}`, {
      method,
      headers: {
        accept: 'application/vnd.github+json',
        ...(auth ? { authorization: auth } : {}),
        'x-github-api-version': '2022-11-28',
        ...(body ? { 'content-type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const text = await res.text();
    if (!res.ok) {
      const message = (JSON.parse(text || '{}') as { message?: string }).message ?? res.statusText;
      throw new GitHubError(`${method} ${path} failed (${res.status}): ${message}`, res.status);
    }
    return (text ? JSON.parse(text) : undefined) as T;
  }

  const asApp = () => `Bearer ${appJwt(config.appId, config.privateKey, now())}`;

  async function installationId({ owner, repo }: RepoRef): Promise<number> {
    try {
      const { id } = await call<{ id: number }>(
        'GET',
        `/repos/${owner}/${repo}/installation`,
        asApp(),
      );
      return id;
    } catch (err) {
      if (err instanceof GitHubError && err.status === 404) {
        throw new NotInstalledError(
          `the Tarebox GitHub App is not installed on ${owner}/${repo}; install it on that repository first`,
          404,
        );
      }
      throw err;
    }
  }

  async function token(ref: RepoRef, allowed: readonly number[]): Promise<string> {
    const id = await installationId(ref);
    if (!allowed.includes(id)) {
      throw new NotInstalledError(
        `GitHub isn't connected for ${ref.owner}/${ref.repo}; connect the account that owns it in Settings`,
        404,
      );
    }
    const key = `${id}:${ref.owner}/${ref.repo}`.toLowerCase();
    const cached = tokens.get(key);
    if (cached && cached.expiresAt - REFRESH_BEFORE_MS > now()) return cached.token;
    const res = await call<{ token: string; expires_at: string }>(
      'POST',
      `/app/installations/${id}/access_tokens`,
      asApp(),
      { repositories: [ref.repo], permissions: PERMISSIONS },
    );
    tokens.set(key, { token: res.token, expiresAt: Date.parse(res.expires_at) });
    return res.token;
  }

  const asRepo = async (ref: RepoRef, allowed: readonly number[]) =>
    `token ${await token(ref, allowed)}`;

  async function installationToken(id: number): Promise<string> {
    const key = `installation:${id}`;
    const cached = tokens.get(key);
    if (cached && cached.expiresAt - REFRESH_BEFORE_MS > now()) return cached.token;
    const res = await call<{ token: string; expires_at: string }>(
      'POST',
      `/app/installations/${id}/access_tokens`,
      asApp(),
      { permissions: { metadata: 'read' } },
    );
    tokens.set(key, { token: res.token, expiresAt: Date.parse(res.expires_at) });
    return res.token;
  }

  async function pages<T>(
    path: (page: number) => string,
    auth: () => Promise<string>,
    pick: (body: unknown) => T[],
  ) {
    const all: T[] = [];
    for (let page = 1; ; page++) {
      const batch = pick(await call<unknown>('GET', path(page), await auth()));
      all.push(...batch);
      if (batch.length < PAGE) return all;
    }
  }

  const secret = () => {
    if (!config.clientSecret) throw new Error('the GitHub App client secret is not set');
    return config.clientSecret;
  };

  async function client(): Promise<string> {
    clientId ??= (await call<{ client_id: string }>('GET', '/app', asApp())).client_id;
    return clientId;
  }

  async function userToken({ code, redirectUri, codeVerifier }: Approval): Promise<string> {
    const res = await http(`${web}/login/oauth/access_token`, {
      method: 'POST',
      headers: { accept: 'application/json', 'content-type': 'application/json' },
      body: JSON.stringify({
        client_id: await client(),
        client_secret: secret(),
        code,
        redirect_uri: redirectUri,
        code_verifier: codeVerifier,
      }),
    });
    // GitHub answers a refused code with a 200 and an error in the body.
    const body = (await res.json().catch(() => ({}))) as {
      access_token?: string;
      error_description?: string;
    };
    if (!body.access_token) {
      throw new GitHubError(
        `GitHub refused the approval: ${body.error_description ?? res.statusText}`,
        res.ok ? 400 : res.status,
      );
    }
    return body.access_token;
  }

  async function revoke(token: string): Promise<void> {
    const id = await client();
    const basic = Buffer.from(`${id}:${secret()}`).toString('base64');
    await call('DELETE', `/applications/${id}/token`, `Basic ${basic}`, { access_token: token });
  }

  return {
    installationId,
    token,
    canConnect: Boolean(config.clientSecret),

    async authorizeUrl(request: {
      state: string;
      redirectUri: string;
      codeChallenge: string;
      pickAccount?: boolean;
    }): Promise<string> {
      const url = new URL('/login/oauth/authorize', web);
      url.search = new URLSearchParams({
        client_id: await client(),
        redirect_uri: request.redirectUri,
        state: request.state,
        code_challenge: request.codeChallenge,
        code_challenge_method: 'S256',
        ...(request.pickAccount ? { prompt: 'select_account' } : {}),
      }).toString();
      return url.href;
    },

    /**
     * The installations on the approving person's own account. The user token proves who they are,
     * and is revoked before this returns.
     */
    async approvedAccounts(approval: Approval): Promise<ApprovedAccounts> {
      const user = await userToken(approval);
      const auth = `Bearer ${user}`;
      try {
        const [me, installations] = await Promise.all([
          call<{ id: number }>('GET', '/user', auth),
          pages(
            (page) => `/user/installations?per_page=${PAGE}&page=${page}`,
            () => Promise.resolve(auth),
            (body) => (body as { installations: InstallationPayload[] }).installations,
          ),
        ]);
        const own = installations.filter((i) => i.account.id === me.id);
        return {
          accounts: own.map((i) => ({ id: i.id, login: i.account.login })),
          organizations: installations
            .filter((i) => i.account.type === 'Organization')
            .map((i) => i.account.login),
        };
      } finally {
        // It is held nowhere else and expires on its own, so a failed revoke must not undo the link.
        await revoke(user).catch(() => {});
      }
    },

    async accounts(ids: readonly number[]): Promise<Account[]> {
      return Promise.all(
        ids.map(async (id): Promise<Account> => {
          try {
            const found = await call<InstallationPayload>(
              'GET',
              `/app/installations/${id}`,
              asApp(),
            );
            return {
              id,
              login: found.account.login,
              status: found.suspended_at ? 'suspended' : 'active',
              manageUrl: found.html_url,
            };
          } catch (err) {
            if (!(err instanceof GitHubError) || err.status !== 404) throw err;
            return { id, login: null, status: 'removed', manageUrl: null };
          }
        }),
      );
    },

    async defaultBranch(ref: RepoRef, allowed: readonly number[]): Promise<string> {
      const repo = await call<{ default_branch: string }>(
        'GET',
        `/repos/${ref.owner}/${ref.repo}`,
        await asRepo(ref, allowed),
      );
      return repo.default_branch;
    },

    async findPullRequest(
      ref: RepoRef,
      branch: string,
      allowed: readonly number[],
    ): Promise<PullRequest | null> {
      const head = encodeURIComponent(`${ref.owner}:${branch}`);
      const open = await call<{ number: number; html_url: string }[]>(
        'GET',
        `/repos/${ref.owner}/${ref.repo}/pulls?state=open&head=${head}`,
        await asRepo(ref, allowed),
      );
      return open[0] ? { number: open[0].number, url: open[0].html_url } : null;
    },

    async openPullRequest(
      ref: RepoRef,
      pr: NewPullRequest,
      allowed: readonly number[],
    ): Promise<PullRequest> {
      const res = await call<{ number: number; html_url: string }>(
        'POST',
        `/repos/${ref.owner}/${ref.repo}/pulls`,
        await asRepo(ref, allowed),
        pr,
      );
      return { number: res.number, url: res.html_url };
    },

    async installUrl(): Promise<string> {
      const { html_url } = await call<{ html_url: string }>('GET', '/app', asApp());
      return `${html_url}/installations/new`;
    },

    async listRepos(allowed: readonly number[]): Promise<InstalledRepo[]> {
      const repos = await Promise.all(
        allowed.map((id) =>
          pages(
            (page) => `/installation/repositories?per_page=${PAGE}&page=${page}`,
            async () => `token ${await installationToken(id)}`,
            (body) => (body as { repositories: RepoPayload[] }).repositories,
          ),
        ),
      );
      return repos
        .flat()
        .map((r) => ({
          owner: r.owner.login,
          name: r.name,
          fullName: r.full_name,
          url: r.html_url,
          private: r.private,
          defaultBranch: r.default_branch,
          pushedAt: r.pushed_at,
        }))
        .sort((a, b) => (b.pushedAt ?? '').localeCompare(a.pushedAt ?? ''));
    },

    async listBranches(ref: RepoRef, allowed: readonly number[]): Promise<string[]> {
      const branches = await pages(
        (page) => `/repos/${ref.owner}/${ref.repo}/branches?per_page=${PAGE}&page=${page}`,
        () => asRepo(ref, allowed),
        (body) => body as { name: string }[],
      );
      return branches.map((b) => b.name);
    },

    identity(): Promise<Identity> {
      bot ??= (async () => {
        const { slug } = await call<{ slug: string }>('GET', '/app', asApp());
        const login = `${slug}[bot]`;
        const { id } = await call<{ id: number }>(
          'GET',
          `/users/${encodeURIComponent(login)}`,
          null,
        );
        return { name: login, email: `${id}+${login}@users.noreply.github.com` };
      })().catch((err: unknown) => {
        bot = undefined;
        throw err;
      });
      return bot;
    },
  };
}

export type GitHubApp = ReturnType<typeof githubApp>;
