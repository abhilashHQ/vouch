import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import {
  bindInstallation,
  createApiKey,
  createTenant,
  DEFAULT_TENANT_ID,
  getApproval,
  getRunForTenant,
  suspendRun,
} from '@tarebox/db';
import { claimRun, sql, testDb, type TestDb } from '@tarebox/db/testing';
import { NotInstalledError } from '@tarebox/github';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import { fakeLive } from './fake-live.ts';

let db: TestDb;
let server: Server;
let base: string;
let owner: string;
let other: string;
let tenantId: string;
let runId: string;
let sessionId: string;
let approvalId: string;
const dead = new Set<number>();
let approved: { id: number; login: string }[] = [];

function request(
  path: string,
  key: string,
  body?: unknown,
  method = body === undefined ? 'GET' : 'POST',
) {
  return fetch(base + path, {
    method,
    headers: { authorization: 'Bearer ' + key, 'content-type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

beforeAll(async () => {
  db = await testDb();
  tenantId = (await createTenant(db, { name: 'owner' })).id;
  owner = await createApiKey(db, tenantId);
  other = await createApiKey(db, DEFAULT_TENANT_ID);
  await bindInstallation(db, tenantId, 77);
  const app = createApp({
    db,
    enqueuePublish: () => Promise.resolve(),
    ready: () => Promise.resolve({ db: true }),
    live: () => fakeLive().reader(),
    github: {
      canConnect: true,
      installUrl: () => Promise.resolve('https://github.com/apps/test'),
      accounts: (ids) =>
        Promise.resolve(
          ids.map((id) =>
            dead.has(id)
              ? { id, login: null, status: 'removed' as const, manageUrl: null }
              : { id, login: 'org', status: 'active' as const, manageUrl: null },
          ),
        ),
      authorizeUrl: ({ state }) => Promise.resolve('https://github.com/login?state=' + state),
      approvedAccounts: () => Promise.resolve({ accounts: approved, organizations: ['acme-org'] }),
      listRepos: (allowed) =>
        Promise.resolve(
          allowed.some((id) => dead.has(id))
            ? Promise.reject(new Error('asked for a dead installation'))
            : allowed.includes(77)
              ? [
                  {
                    owner: 'org',
                    name: 'repo',
                    fullName: 'org/repo',
                    url: 'https://github.com/org/repo',
                    private: true,
                    defaultBranch: 'main',
                    pushedAt: null,
                  },
                ]
              : [],
        ),
      listBranches: (_, allowed) =>
        allowed.includes(77)
          ? Promise.resolve(['main'])
          : Promise.reject(new NotInstalledError('unbound', 404)),
    },
  });
  server = app.listen(0);
  base = 'http://localhost:' + (server.address() as AddressInfo).port;
  const response = await request('/sessions', owner, { message: 'private' });
  expect(response.status).toBe(201);
  const { session, run } = (await response.json()) as {
    session: { id: string };
    run: { id: string };
  };
  sessionId = session.id;
  runId = run.id;
  const claim = await claimRun(db, runId, 'worker');
  const approval = await suspendRun(db, runId, claim!.attempt, {
    step: 1,
    callId: 'call',
    tool: 'shell',
    args: {},
  });
  approvalId = approval!.id;
});

afterAll(async () => {
  server.close();
  await db.$client.close();
});

it('leaves probes open and rejects missing, invalid and revoked credentials', async () => {
  for (const path of ['/readyz', '/healthz']) expect((await fetch(base + path)).status).toBe(200);
  expect((await fetch(base + '/runs')).status).toBe(401);
  expect((await request('/runs', 'unknown')).status).toBe(401);
  const revoked = await createApiKey(db, tenantId, 'revoked');
  await db.execute(sql`update api_keys set revoked_at=now() where name='revoked'`);
  expect((await request('/runs', revoked)).status).toBe(401);
});

it.each([
  ['/runs/:run', undefined],
  ['/runs/:run/events', undefined],
  ['/runs/:run/stream', undefined],
  ['/runs/:run/cancel', {}],
  ['/sessions/:session', undefined],
  ['/sessions/:session/commits/draft', {}],
  ['/sessions/:session/commits', { message: 'commit' }],
  ['/sessions/:session/publish', {}],
  ['/sessions/:session/messages', { message: 'next' }],
  ['/approvals/:approval', { decision: 'allow' }],
] as const)('hides foreign %s', async (path, body) => {
  const url = path
    .replace(':run', runId)
    .replace(':session', sessionId)
    .replace(':approval', approvalId);
  const response = await request(url, other, body);
  expect(response.status).toBe(404);
  expect(await response.json()).toEqual({ error: 'not_found' });
});

it('only allows the owner to decide and hides even a decided approval', async () => {
  expect((await getRunForTenant(db, runId, tenantId))?.status).toBe('waiting');
  expect((await getApproval(db, approvalId, tenantId))?.status).toBe('pending');
  const decide = (key: string) => request('/approvals/' + approvalId, key, { decision: 'allow' });
  expect((await decide(owner)).status).toBe(200);
  expect((await decide(owner)).status).toBe(409);
  expect((await decide(other)).status).toBe(404);
});

it('assigns standalone runs and filters both collections by credential', async () => {
  const response = await request('/runs', owner, {
    repoUrl: 'https://github.com/org/repo',
    task: 'fix',
    testCommand: 'test',
  });
  expect(await response.json()).toMatchObject({ run: { tenantId, sessionId: null } });
  expect(await (await request('/runs', other)).json()).toEqual({ runs: [] });
  expect(await (await request('/sessions', other)).json()).toEqual({ sessions: [] });
  expect(await (await request('/sessions', owner)).json()).toMatchObject({
    sessions: [{ id: sessionId }],
  });
});

it('isolates settings and installation access', async () => {
  const settings = { model: 'private' };
  expect((await request('/settings', owner, settings, 'PUT')).status).toBe(200);
  expect(await (await request('/settings', other)).json()).toEqual({ settings: {} });
  expect(await (await request('/settings', owner)).json()).toEqual({ settings });
  expect(await (await request('/github/repos', other)).json()).toMatchObject({ repos: [] });
  expect(await (await request('/github/repos', owner)).json()).toMatchObject({
    repos: [{ fullName: 'org/repo' }],
  });
  const branches = '/github/repos/org/repo/branches';
  expect((await request(branches, other)).status).toBe(404);
  expect((await request(branches, owner)).status).toBe(200);
});

it('links only approved accounts, never one another tenant holds, and unlinks its own', async () => {
  const proof = 'v'.repeat(43);
  const redirectUri = 'https://tarebox.test/github/callback';
  const approve = (key: string) =>
    request('/github/accounts', key, { code: 'c', redirectUri, codeVerifier: proof });
  const accounts = async (key: string) =>
    ((await (await request('/github/repos', key)).json()) as { accounts: unknown[] }).accounts;

  const query = new URLSearchParams({ state: proof, redirectUri, codeChallenge: proof });
  expect(await (await request(`/github/authorize?${query.toString()}`, other)).json()).toEqual({
    url: 'https://github.com/login?state=' + proof,
  });
  expect((await request('/github/authorize?state=short', other)).status).toBe(400);

  approved = [{ id: 77, login: 'org' }];
  expect(await (await approve(other)).json()).toMatchObject({ connected: [], taken: ['org'] });
  expect(await accounts(other)).toEqual([]);

  approved = [{ id: 88, login: 'me' }];
  expect(await (await approve(other)).json()).toMatchObject({
    connected: ['me'],
    taken: [],
    organizations: ['acme-org'],
  });
  expect((await approve(other)).status).toBe(200);

  dead.add(88);
  const listed = await request('/github/repos', other);
  expect(listed.status).toBe(200);
  expect(await listed.json()).toMatchObject({
    accounts: [{ id: 88, login: 'me', status: 'removed' }],
    repos: [],
  });

  approved = [{ id: 99, login: 'me' }];
  await approve(other);
  expect(await accounts(other)).toMatchObject([{ id: 99, status: 'active' }]);

  expect((await request('/github/accounts/99', owner, undefined, 'DELETE')).status).toBe(404);
  expect((await request('/github/accounts/99', other, undefined, 'DELETE')).status).toBe(200);
  expect(await accounts(other)).toEqual([]);
});

it('limits all three admissions and gives a positive retry delay', async () => {
  const capped = await createTenant(db, { name: 'capped', maxQueued: 1 });
  const key = await createApiKey(db, capped.id);
  const first = await request('/sessions', key, { message: 'first' });
  const { session } = (await first.json()) as { session: { id: string } };
  for (const [path, body] of [
    ['/runs', { repoUrl: 'https://github.com/org/repo', task: 'fix', testCommand: 'test' }],
    ['/sessions', { message: 'second' }],
    ['/sessions/' + session.id + '/messages', { message: 'more' }],
  ] as const) {
    const response = await request(path, key, body);
    expect(response.status).toBe(429);
    expect(response.headers.get('retry-after')).toMatch(/^[1-9]\d*$/);
    expect(await response.json()).toEqual({ error: 'quota_exceeded' });
  }
});
