import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import {
  appendRunEvents,
  createApiKey,
  DEFAULT_TENANT_ID,
  completeRun,
  getRunForTenant,
  getSession,
  keyBox,
  openProviderKey,
  publishModels,
  recordPullRequest,
  setPublishState,
  withdrawModels,
} from '@tarebox/db';
import { claimRun, reset, testDb, type TestDb } from '@tarebox/db/testing';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createMockProvider, LLMError } from '@tarebox/llm';
import type { PublishJobData } from '@tarebox/queue';
import { createApp } from '../src/app.ts';
import { fakeLive } from './fake-live.ts';

const box = keyBox('ab'.repeat(32));
let db: TestDb;
let server: Server;
let base: string;
let authorization: string;
let published: PublishJobData[];
let onEnqueue: ((job: PublishJobData) => Promise<void>) | undefined;
let checks: Record<string, boolean>;

beforeAll(async () => {
  db = await testDb();
  authorization = `Bearer ${await createApiKey(db, DEFAULT_TENANT_ID)}`;
  const app = createApp({
    db,
    keyBox: box,
    providerModels: (provider, apiKey) =>
      apiKey.startsWith('good')
        ? Promise.resolve([{ id: 'm', label: 'M', efforts: ['low'] }])
        : Promise.reject(
            new LLMError({
              kind: apiKey.startsWith('down') ? 'network' : 'auth',
              provider,
              message: `rejected ${apiKey}`,
            }),
          ),
    enqueuePublish: async (job) => {
      await onEnqueue?.(job);
      published.push(job);
    },
    createLLM: () =>
      createMockProvider(() => ({ content: [{ type: 'text', text: 'Add isBlank helper' }] })),
    ready: () => Promise.resolve(checks),
    live: () => fakeLive().reader(),
  });
  server = app.listen(0);
  base = `http://localhost:${(server.address() as AddressInfo).port}`;
});

afterAll(() => {
  server.close();
});

beforeEach(async () => {
  await reset(db);
  published = [];
  onEnqueue = undefined;
  checks = { db: true, redis: true };
});

type ApiRun = { id: string; status: string; [key: string]: unknown };
type ApiSession = {
  id: string;
  title: string;
  turns?: ApiRun[] | number;
  lastStatus?: string | null;
  [key: string]: unknown;
};

type Body = {
  run?: ApiRun;
  session?: ApiSession;
  sessions?: ApiSession[];
  runs?: ApiRun[];
  error?: string;
  issues?: { path: string; message: string }[];
  [key: string]: unknown;
};

const runOf = (body: Body) => body.run!;
const idsOf = (body: Body) => body.runs!.map((r) => r.id);

async function api(path: string, init: RequestInit = {}) {
  const res = await fetch(base + path, {
    ...init,
    headers: { authorization, 'content-type': 'application/json', ...init.headers },
  });
  return { status: res.status, headers: res.headers, body: (await res.json()) as Body };
}

const post = (path: string, body: unknown) =>
  api(path, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) });

const valid = {
  repoUrl: 'https://github.com/abhilashHQ/pullo-fixture',
  task: 'Make the failing test pass',
  testCommand: 'npm test',
};

describe('POST /runs', () => {
  it('persists a queued run', async () => {
    const res = await post('/runs', { ...valid, config: { provider: 'gemini', maxSteps: 20 } });

    expect(res.status).toBe(201);
    expect(res.body.run).toMatchObject({
      status: 'queued',
      task: valid.task,
      config: { maxSteps: 20 },
    });
    expect(res.headers.get('location')).toBe(`/runs/${runOf(res.body).id}`);
    expect((await getRunForTenant(db, runOf(res.body).id, DEFAULT_TENANT_ID))?.status).toBe(
      'queued',
    );
  });

  it.each([
    ['a missing task', { repoUrl: valid.repoUrl, testCommand: 'x' }, 'task'],
    ['a non-https repo url', { ...valid, repoUrl: 'ftp://example.com/r' }, 'repoUrl'],
    ['an unknown field', { ...valid, sudo: true }, ''],
    ['an out-of-range budget', { ...valid, config: { maxSteps: 1000 } }, 'config.maxSteps'],
    ['a blank task', { ...valid, task: '   ' }, 'task'],
  ])('rejects %s', async (_name, body, path) => {
    const res = await post('/runs', body);
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('invalid_request');
    expect(res.body.issues!.map((i) => i.path)).toContain(path);
    expect((await api('/runs')).body.runs).toEqual([]);
  });

  it('rejects malformed json', async () => {
    const res = await post('/runs', '{"task": ');
    expect(res).toMatchObject({ status: 400, body: { error: 'invalid_json' } });
  });
});

describe('GET /runs', () => {
  it('lists newest first and filters by status', async () => {
    const a = runOf((await post('/runs', valid)).body);
    const b = runOf((await post('/runs', valid)).body);
    await post(`/runs/${a.id}/cancel`, {});

    expect(idsOf((await api('/runs')).body)).toEqual([b.id, a.id]);
    expect(idsOf((await api('/runs?status=cancelled')).body)).toEqual([a.id]);
  });

  it('validates query parameters', async () => {
    expect((await api('/runs?limit=0')).status).toBe(400);
    expect((await api('/runs?status=weird')).status).toBe(400);
  });
});

describe('GET /runs/:id', () => {
  it('returns one run', async () => {
    const created = runOf((await post('/runs', valid)).body);
    const res = await api(`/runs/${created.id}`);
    expect(res).toMatchObject({ status: 200, body: { run: { id: created.id } } });
  });

  it('answers 404 for an unknown id and 400 for a malformed one', async () => {
    expect((await api('/runs/00000000-0000-4000-8000-000000000000')).status).toBe(404);
    expect((await api('/runs/not-a-uuid')).status).toBe(400);
  });
});

describe('GET /runs/:id/events', () => {
  const llm = (seq: number) => ({
    seq,
    type: 'llm' as const,
    step: seq + 1,
    data: { text: `s${seq}` },
  });

  it('returns the current attempt by default, and pages with afterSeq', async () => {
    const run = runOf((await post('/runs', valid)).body);
    await claimRun(db, run.id, 'w1', 0);
    await claimRun(db, run.id, 'w2');
    await appendRunEvents(db, run.id, 1, [llm(0)]);
    await appendRunEvents(db, run.id, 2, [llm(0), llm(1), llm(2)]);

    const all = await api(`/runs/${run.id}/events`);
    expect(all.body).toMatchObject({ attempt: 2, status: 'running' });
    expect((all.body.events as { seq: number }[]).map((e) => e.seq)).toEqual([0, 1, 2]);

    const newer = await api(`/runs/${run.id}/events?afterSeq=0`);
    expect((newer.body.events as { seq: number }[]).map((e) => e.seq)).toEqual([1, 2]);

    const old = await api(`/runs/${run.id}/events?attempt=1`);
    expect(old.body).toMatchObject({ attempt: 1, events: [{ seq: 0, data: { text: 's0' } }] });
  });

  it('answers 404 for unknown runs and 400 for bad queries', async () => {
    expect((await api('/runs/00000000-0000-4000-8000-000000000000/events')).status).toBe(404);
    const run = runOf((await post('/runs', valid)).body);
    expect((await api(`/runs/${run.id}/events?limit=0`)).status).toBe(400);
  });
});

describe('sessions', () => {
  const start = { repoUrl: valid.repoUrl, message: 'Why do the tests fail?', baseRef: 'bug/x' };

  async function finish(runId: string) {
    const { attempt } = (await claimRun(db, runId, 'w'))!;
    await completeRun(db, runId, attempt, { status: 'succeeded', summary: 'answered' });
  }

  it('starts a session with its first turn', async () => {
    const res = await post('/sessions', start);
    expect(res.status).toBe(201);
    expect(res.body.session).toMatchObject({
      title: start.message,
      baseRef: 'bug/x',
      testCommand: null,
    });
    expect(res.body.run).toMatchObject({ turn: 1, task: start.message, status: 'queued' });
    expect(res.headers.get('location')).toBe(`/sessions/${res.body.session!.id}`);
    expect((await getRunForTenant(db, res.body.run!.id, DEFAULT_TENANT_ID))?.status).toBe('queued');
  });

  it('holds a conversation: busy while working, next turn after', async () => {
    const { session, run } = (await post('/sessions', start)).body;

    const early = await post(`/sessions/${session!.id}/messages`, { message: 'and?' });
    expect(early).toMatchObject({ status: 409, body: { error: 'busy' } });

    await finish(run!.id);
    const next = await post(`/sessions/${session!.id}/messages`, { message: 'Now fix it' });
    expect(next).toMatchObject({ status: 201, body: { run: { turn: 2, task: 'Now fix it' } } });

    expect(next.body.run).toMatchObject({ mode: 'confirm' });

    const full = await api(`/sessions/${session!.id}`);
    expect((full.body.session!.turns as ApiRun[]).map((t) => [t.turn, t.status])).toEqual([
      [1, 'succeeded'],
      [2, 'queued'],
    ]);
  });

  it('lists sessions, most recent first', async () => {
    const a = (await post('/sessions', { ...start, message: 'first chat' })).body;
    await post('/sessions', { ...start, message: 'second chat' });
    await finish(a.run!.id);
    await post(`/sessions/${a.session!.id}/messages`, { message: 'back to the first' });

    const list = (await api('/sessions')).body.sessions!;
    expect(list.map((s) => [s.title, s.turns, s.lastStatus])).toEqual([
      ['first chat', 2, 'queued'],
      ['second chat', 1, 'queued'],
    ]);
  });

  it('says which listed sessions their checks block, without sending the checks', async () => {
    const { run } = (await post('/sessions', start)).body;
    const { attempt } = (await claimRun(db, run!.id, 'w'))!;
    await completeRun(db, run!.id, attempt, {
      status: 'succeeded',
      checks: [{ kind: 'secret', severity: 'block', file: '.env', message: 'a secret' }],
    });
    await post('/sessions', { ...start, message: 'another chat' });

    const list = (await api('/sessions')).body.sessions!;
    expect(list.map((s) => s.blocked)).toEqual([false, true]);
    expect(list[1]).not.toHaveProperty('checks');
  });

  it("refuses approval modes the Codex engine can't enforce, and defaults it to auto", async () => {
    const codex = { ...start, config: { engine: 'codex' } };
    const refused = await post('/sessions', { ...codex, mode: 'confirm' });
    expect(refused.status).toBe(400);
    expect(refused.body).toMatchObject({ error: 'mode_unsupported' });

    const res = await post('/sessions', codex);
    expect(res.status).toBe(201);
    expect(res.body.run).toMatchObject({ mode: 'auto' });
    await finish(res.body.run!.id);
    const id = res.body.session!.id;
    expect((await post(`/sessions/${id}/messages`, { message: 'go', mode: 'edits' })).status).toBe(
      400,
    );
    const next = await post(`/sessions/${id}/messages`, { message: 'go' });
    expect(next.body.run).toMatchObject({ mode: 'auto' });
  });

  it('takes a different model for each message, and keeps the last one', async () => {
    const first = { engine: 'codex', model: 'gpt-x', effort: 'high', fast: true };
    const { session, run } = (await post('/sessions', { ...start, config: first })).body;
    expect(run!.config).toEqual(first);
    await finish(run!.id);

    const second = { provider: 'gemini', model: 'g' };
    const next = await post(`/sessions/${session!.id}/messages`, {
      message: 'go',
      mode: 'edits',
      config: second,
    });
    expect(next.status).toBe(201);
    expect(next.body.run!.config).toEqual(second);
    await finish(next.body.run!.id);

    const last = await post(`/sessions/${session!.id}/messages`, { message: 'again' });
    expect(last.body.run!.config).toEqual(second);
    const turns = (await api(`/sessions/${session!.id}`)).body.session!.turns as ApiRun[];
    expect(turns[0]!.config).toEqual(first);
  });

  it('refuses a level or speed the listed model does not have', async () => {
    await publishModels(db, 'codex', [{ id: 'gpt-x', label: 'GPT-X', efforts: ['low'] }]);
    expect((await api('/models')).body.models).toEqual({
      codex: [{ id: 'gpt-x', label: 'GPT-X', efforts: ['low'] }],
    });
    const ask = (config: object) =>
      post('/sessions', { ...start, config: { engine: 'codex', model: 'gpt-x', ...config } });
    expect((await ask({ effort: 'ultra' })).body.message).toBe(
      'GPT-X has no ultra reasoning level',
    );
    expect((await ask({ fast: true })).status).toBe(400);
    expect((await ask({ effort: 'low"\nx=1' })).status).toBe(400);
    const { status, body } = await ask({ effort: 'low' });
    expect(status).toBe(201);
    await finish(body.run!.id);
    const again = await post(`/sessions/${body.session!.id}/messages`, {
      message: 'go',
      config: { engine: 'codex', model: 'gpt-x', effort: 'max' },
    });
    expect(again.status).toBe(400);
    await withdrawModels(db, 'codex');
  });

  it('saves a provider key once the provider accepts it, and never gives it back', async () => {
    const put = (apiKey: string, provider = 'openai') =>
      api(`/provider-keys/${provider}`, { method: 'PUT', body: JSON.stringify({ apiKey }) });
    const refused = await put('bad-0123456789abcdef');
    expect(refused.status).toBe(400);
    expect(JSON.stringify(refused.body)).not.toContain('0123456789');
    expect((await put('down-0123456789abcdef')).status).toBe(502);
    expect((await put('good key with spaces')).status).toBe(400);
    expect((await put('good-0123456789abcdef', 'codex')).status).toBe(400);
    expect((await api('/provider-keys')).body).toEqual({ keys: [], canSave: true });

    const saved = await put('good-0123456789abcdef');
    expect(saved.status).toBe(200);
    const listed = await api('/provider-keys');
    expect(listed.body.keys).toMatchObject([{ provider: 'openai', last4: 'cdef' }]);
    expect(JSON.stringify([saved.body, listed.body])).not.toContain('0123456789');
    expect(await openProviderKey(db, box, DEFAULT_TENANT_ID, 'openai')).toMatchObject({
      apiKey: 'good-0123456789abcdef',
    });
    expect((await api('/models')).body.models).toMatchObject({ openai: [{ id: 'm' }] });
    const asked = await post('/sessions', {
      ...start,
      config: { provider: 'openai', model: 'm', effort: 'max' },
    });
    expect(asked.body.message).toBe('M has no max reasoning level');

    const remove = () => api('/provider-keys/openai', { method: 'DELETE' });
    expect((await remove()).status).toBe(200);
    expect((await remove()).status).toBe(404);
    expect((await api('/models')).body.models).toEqual({});
  });

  it('validates input and reports unknown sessions', async () => {
    expect((await post('/sessions', { ...start, message: '  ' })).status).toBe(400);
    expect((await post('/sessions', { repoUrl: valid.repoUrl })).status).toBe(400);
    const unknown = '00000000-0000-4000-8000-000000000000';
    expect((await api(`/sessions/${unknown}`)).status).toBe(404);
    expect((await post(`/sessions/${unknown}/messages`, { message: 'hi' })).status).toBe(404);
    expect((await post(`/sessions/${unknown}/messages`, {})).status).toBe(400);
    expect(
      (await post(`/sessions/${unknown}/messages`, { message: 'hi', mode: 'yolo' })).status,
    ).toBe(400);
  });
});

describe('POST /sessions/:id/publish', () => {
  async function chatWith(outcome: Parameters<typeof completeRun>[3]) {
    const { session, run } = (
      await post('/sessions', {
        repoUrl: 'https://github.com/abhilashHQ/pullo-playground',
        message: 'Fix the cache',
      })
    ).body;
    const { attempt } = (await claimRun(db, run!.id, 'w'))!;
    await completeRun(db, run!.id, attempt, outcome);
    return session!.id;
  }

  it('asks for a commit first, then queues a publish that opens a pull request', async () => {
    const id = await chatWith({ status: 'succeeded', diff: 'diff --git a/a b/a\n' });
    expect(await post(`/sessions/${id}/publish`, {})).toMatchObject({
      status: 409,
      body: { error: 'uncommitted', message: 'commit your changes before opening a pull request' },
    });
    await post(`/sessions/${id}/commits`, { message: 'Change a' });
    const res = await post(`/sessions/${id}/publish`, {});
    expect(res.status).toBe(202);
    expect(res.body.session).toMatchObject({ publishState: 'queued' });
    expect(published).toEqual([{ sessionId: id, turn: 1, openPullRequest: true }]);
  });

  it('says so when the publish cannot be queued, and lets the user retry', async () => {
    const id = await chatWith({ status: 'succeeded', diff: 'diff --git a/a b/a\n' });
    await post(`/sessions/${id}/commits`, { message: 'Change a' });
    onEnqueue = () => Promise.reject(new Error('Redis is down'));
    const res = await post(`/sessions/${id}/publish`, {});
    expect(res).toMatchObject({ status: 503, body: { error: 'queue_unavailable' } });
    expect(res.body.message).toBeTruthy();
    expect(await getSession(db, id, DEFAULT_TENANT_ID)).toMatchObject({
      publishState: 'failed',
      publishError: res.body.message,
    });

    onEnqueue = undefined;
    expect((await post(`/sessions/${id}/publish`, {})).status).toBe(202);
    expect((await getSession(db, id, DEFAULT_TENANT_ID))?.publishState).toBe('queued');
  });

  it('keeps the outcome of a publish that finishes before the request does', async () => {
    const id = await chatWith({ status: 'succeeded', diff: 'diff --git a/a b/a\n' });
    await post(`/sessions/${id}/commits`, { message: 'Change a' });
    onEnqueue = () => setPublishState(db, id, 'pushed', DEFAULT_TENANT_ID);
    await post(`/sessions/${id}/publish`, {});
    expect((await getSession(db, id, DEFAULT_TENANT_ID))?.publishState).toBe('pushed');
  });

  it("refuses while the latest turn's tests fail, with the reason", async () => {
    const id = await chatWith({ status: 'failed', failureKind: 'tests_failed', diff: 'd' });
    const res = await post(`/sessions/${id}/publish`, {});
    expect(res).toMatchObject({
      status: 409,
      body: {
        error: 'not_publishable',
        message: "the latest turn's tests fail, so there is nothing to publish yet",
      },
    });
    expect(published).toEqual([]);
  });

  it('404s for an unknown chat', async () => {
    const res = await post('/sessions/00000000-0000-4000-8000-000000000000/publish', {});
    expect(res.status).toBe(404);
  });
});

describe('commits', () => {
  async function chatWith(diff: string) {
    const { session, run } = (
      await post('/sessions', {
        repoUrl: 'https://github.com/abhilashHQ/pullo-playground',
        message: 'Add isBlank',
      })
    ).body;
    const { attempt } = (await claimRun(db, run!.id, 'w'))!;
    await completeRun(db, run!.id, attempt, { status: 'succeeded', diff });
    return session!.id;
  }
  const diff =
    'diff --git a/src/strings.js b/src/strings.js\n--- a/src/strings.js\n+++ b/src/strings.js\n@@ -1 +1 @@\n-a\n+b\n';

  it('drafts a message, then saves the edited one', async () => {
    const id = await chatWith(diff);
    const draft = await post(`/sessions/${id}/commits/draft`, {});
    expect(draft).toMatchObject({ status: 200, body: { message: 'Add isBlank helper' } });

    const saved = await post(`/sessions/${id}/commits`, { message: '  Add isBlank to strings  ' });
    expect(saved.status).toBe(201);
    expect(
      (await getSession(db, id, DEFAULT_TENANT_ID))?.commits.map((c) => [c.turn, c.message]),
    ).toEqual([[1, 'Add isBlank to strings']]);
    expect(published).toEqual([]);

    const again = await post(`/sessions/${id}/commits/draft`, {});
    expect(again).toMatchObject({
      status: 409,
      body: { error: 'nothing_to_commit', message: 'nothing has changed since the last commit' },
    });
  });

  it('rejects an empty message', async () => {
    const id = await chatWith(diff);
    expect((await post(`/sessions/${id}/commits`, { message: '   ' })).status).toBe(400);
  });

  it('pushes the commit right away once the chat has a pull request', async () => {
    const id = await chatWith(diff);
    await recordPullRequest(db, id, { prNumber: 2, prUrl: 'https://github.com/x/y/pull/2' });
    await post(`/sessions/${id}/commits`, { message: 'Add isBlank' });
    expect(published).toEqual([{ sessionId: id, turn: 1, openPullRequest: false }]);
    expect((await getSession(db, id, DEFAULT_TENANT_ID))?.publishState).toBe('queued');
  });

  it('keeps the commit and marks the push failed when it cannot be queued', async () => {
    const id = await chatWith(diff);
    await recordPullRequest(db, id, { prNumber: 2, prUrl: 'https://github.com/x/y/pull/2' });
    onEnqueue = () => Promise.reject(new Error('Redis is down'));
    expect((await post(`/sessions/${id}/commits`, { message: 'Add isBlank' })).status).toBe(201);
    const session = await getSession(db, id, DEFAULT_TENANT_ID);
    expect(session?.commits).toHaveLength(1);
    expect(session?.publishState).toBe('failed');
    expect(session?.publishError).toBeTruthy();
  });

  it('keeps the outcome of a push that finishes before the request does', async () => {
    const id = await chatWith(diff);
    await recordPullRequest(db, id, { prNumber: 2, prUrl: 'https://github.com/x/y/pull/2' });
    onEnqueue = () => setPublishState(db, id, 'pushed', DEFAULT_TENANT_ID);
    await post(`/sessions/${id}/commits`, { message: 'Add isBlank' });
    expect((await getSession(db, id, DEFAULT_TENANT_ID))?.publishState).toBe('pushed');
  });
});

describe('POST /runs/:id/cancel', () => {
  it('cancels once, then reports the run as finished', async () => {
    const created = runOf((await post('/runs', valid)).body);
    const first = await post(`/runs/${created.id}/cancel`, {});
    expect(first).toMatchObject({ status: 200, body: { run: { status: 'cancelled' } } });
    const second = await post(`/runs/${created.id}/cancel`, {});
    expect(second).toMatchObject({
      status: 409,
      body: { error: 'already_finished', status: 'cancelled' },
    });
  });
});

describe('health', () => {
  it('reports liveness and readiness', async () => {
    expect((await api('/healthz')).status).toBe(200);
    expect(await api('/readyz')).toMatchObject({ status: 200, body: { db: true, redis: true } });
    checks = { db: true, redis: false };
    expect(await api('/readyz')).toMatchObject({ status: 503, body: { redis: false } });
  });

  it('answers unknown routes with json', async () => {
    expect(await api('/nope')).toMatchObject({ status: 404, body: { error: 'not_found' } });
  });
});
