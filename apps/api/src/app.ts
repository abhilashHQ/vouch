import {
  addTurn,
  QuotaExceededError,
  latestWork,
  cancelRun,
  createRun,
  createSession,
  decideAndResumeForTenant,
  getApproval,
  getRunForTenant,
  installationIds,
  linkInstallation,
  listInstallations,
  listProviderKeys,
  modelsFor,
  removeProviderKey,
  saveProviderKey,
  tenantForKey,
  commitRefusal,
  createCommit,
  getSession,
  getSettings,
  pullRequestRefusal,
  saveSettings,
  recordPublishError,
  setPublishState,
  unlinkInstallation,
  listRunEvents,
  listRunsForTenant,
  listSessions,
  type ModelCatalog,
  type Settings,
} from '@tarebox/db';
import type { PublishJobData } from '@tarebox/queue';
import { carrier } from '@tarebox/telemetry';
import express, { type ErrorRequestHandler, type Express } from 'express';
import { ZodError } from 'zod';
import {
  commitBody,
  createRunBody,
  decisionBody,
  createSessionBody,
  definedOnly,
  githubApprovalBody,
  githubAuthorizeQuery,
  installationParam,
  listEventsQuery,
  listRunsQuery,
  listSessionsQuery,
  providerKeyBody,
  providerParam,
  repoParams,
  runIdParam,
  settingsBody,
  sendMessageBody,
  streamQuery,
} from './schemas.ts';
import { recordApprovalWait } from './expiry.ts';
import { traceRequests } from './tracing.ts';
import { draftCommitMessage } from './commit-message.ts';
import { parseCursor, streamRun } from './stream.ts';
import type { AppDeps } from './types.ts';
import { GitHubError, NotInstalledError } from '@tarebox/github';
import { LLMError } from '@tarebox/llm';

const APPROVAL_MODES = new Set(['confirm', 'edits']);
const QUEUE_UNAVAILABLE =
  "Your commits are saved, but the push couldn't be queued. Try again in a minute.";
const codexRefusal = {
  error: 'mode_unsupported',
  message: "the Codex engine can't stop for approvals; use plan or auto",
};

const configFrom = ({ provider, ...rest }: Settings) => ({
  ...(provider === 'codex' ? { engine: 'codex' } : provider ? { provider } : {}),
  ...rest,
});

/** Why the picked model can't run with these options, going by what it's listed with. */
function optionRefusal(config: Record<string, unknown>, catalog: ModelCatalog): string | null {
  const provider = config.engine === 'codex' ? 'codex' : config.provider;
  const model = catalog[String(provider)]?.find((m) => m.id === config.model);
  if (!model) return null;
  if (typeof config.effort === 'string' && !model.efforts?.includes(config.effort)) {
    return `${model.label} has no ${config.effort} reasoning level`;
  }
  if (config.fast && !model.fast) return `${model.label} has no fast mode`;
  return null;
}

const errorHandler: ErrorRequestHandler = (err: unknown, _req, res, _next) => {
  if (err instanceof QuotaExceededError) {
    res.set('Retry-After', String(err.retryAfterS)).status(429).json({ error: 'quota_exceeded' });
    return;
  }
  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'invalid_request',
      issues: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
    return;
  }
  const type = (err as { type?: string }).type;
  if (type === 'entity.parse.failed') {
    res.status(400).json({ error: 'invalid_json' });
    return;
  }
  if (type === 'entity.too.large') {
    res.status(413).json({ error: 'body_too_large' });
    return;
  }
  console.error(err);
  res.status(500).json({ error: 'internal' });
};

export function createApp(deps: AppDeps): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(traceRequests);

  app.get('/healthz', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/readyz', async (_req, res) => {
    const checks = await deps.ready();
    res.status(Object.values(checks).every(Boolean) ? 200 : 503).json(checks);
  });

  app.use(async (req, res, next) => {
    const key = /^Bearer +([^\s]+)$/i.exec(req.get('authorization') ?? '')?.[1];
    const tenant = key && (await tenantForKey(deps.db, key));
    if (!tenant) {
      res.set('WWW-Authenticate', 'Bearer').status(401).json({ error: 'unauthorized' });
      return;
    }
    req.tenant = tenant;
    next();
  });
  app.use(express.json({ limit: '100kb' }));

  app.post('/runs', async (req, res) => {
    const body = createRunBody.parse(req.body);
    const run = await createRun(
      deps.db,
      { ...definedOnly(body), traceContext: carrier() },
      req.tenant.id,
    );
    res.status(201).location(`/runs/${run.id}`).json({ run });
  });

  app.get('/runs', async (req, res) => {
    const query = definedOnly(listRunsQuery.parse(req.query));
    res.json({ runs: await listRunsForTenant(deps.db, query, req.tenant.id) });
  });

  app.get('/runs/:id', async (req, res) => {
    const { id } = runIdParam.parse(req.params);
    const run = await getRunForTenant(deps.db, id, req.tenant.id);
    if (!run) {
      res.status(404).json({ error: 'not_found' });
      return;
    }
    res.json({ run });
  });

  app.get('/runs/:id/events', async (req, res) => {
    const { id } = runIdParam.parse(req.params);
    const query = definedOnly(listEventsQuery.parse(req.query));
    const run = await getRunForTenant(deps.db, id, req.tenant.id);
    if (!run) {
      res.status(404).json({ error: 'not_found' });
      return;
    }
    const attempt = query.attempt ?? run.attempt;
    const events = await listRunEvents(deps.db, id, { ...query, attempt }, req.tenant.id);
    res.json({ attempt, status: run.status, events });
  });

  app.get('/runs/:id/stream', async (req, res) => {
    const { id } = runIdParam.parse(req.params);
    const query = definedOnly(streamQuery.parse(req.query));
    if (!(await getRunForTenant(deps.db, id, req.tenant.id))) {
      res.status(404).json({ error: 'not_found' });
      return;
    }
    res.writeHead(200, {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache, no-transform',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
    });
    res.write('retry: 2000\n\n');

    const abort = new AbortController();
    const reader = deps.live();
    res.on('close', () => {
      abort.abort();
      reader.close();
    });
    try {
      await streamRun({
        db: deps.db,
        tenantId: req.tenant.id,
        reader,
        runId: id,
        cursor: parseCursor(req.get('last-event-id'), query),
        send: (event, data, eventId) => {
          res.write(
            `event: ${event}\n${eventId ? `id: ${eventId}\n` : ''}data: ${JSON.stringify(data)}\n\n`,
          );
        },
        ping: () => res.write(': ping\n\n'),
        signal: abort.signal,
        ...(deps.liveBlockMs ? { blockMs: deps.liveBlockMs } : {}),
      });
    } catch (err) {
      if (!abort.signal.aborted) console.error(`stream for run ${id} failed`, err);
    } finally {
      reader.close();
      res.end();
    }
  });

  app.post('/runs/:id/cancel', async (req, res) => {
    const { id } = runIdParam.parse(req.params);
    const run = await getRunForTenant(deps.db, id, req.tenant.id);
    if (!run) {
      res.status(404).json({ error: 'not_found' });
      return;
    }
    if (!(await cancelRun(deps.db, id, req.tenant.id))) {
      res.status(409).json({ error: 'already_finished', status: run.status });
      return;
    }
    res.json({ run: await getRunForTenant(deps.db, id, req.tenant.id) });
  });

  app.post('/sessions', async (req, res) => {
    const body = createSessionBody.parse(req.body);
    const config =
      Object.keys(body.config).length > 0
        ? body.config
        : configFrom(await getSettings(deps.db, req.tenant.id));
    const codex = 'engine' in config && config.engine === 'codex';
    const mode = body.mode ?? (codex ? 'auto' : undefined);
    if (codex && mode && APPROVAL_MODES.has(mode)) {
      res.status(400).json(codexRefusal);
      return;
    }
    const why = optionRefusal(config, await modelsFor(deps.db, req.tenant.id));
    if (why) {
      res.status(400).json({ error: 'option_unsupported', message: why });
      return;
    }
    const { session, run } = await createSession(
      deps.db,
      {
        ...definedOnly({ ...body, config, mode }),
        traceContext: carrier(),
      },
      req.tenant.id,
    );
    res.status(201).location(`/sessions/${session.id}`).json({ session, run });
  });

  app.get('/models', async (req, res) => {
    res.json({ models: await modelsFor(deps.db, req.tenant.id) });
  });

  app.get('/settings', async (req, res) => {
    res.json({ settings: await getSettings(deps.db, req.tenant.id) });
  });

  app.put('/settings', async (req, res) => {
    const body = definedOnly(settingsBody.parse(req.body));
    res.json({ settings: await saveSettings(deps.db, req.tenant.id, body) });
  });

  app.get('/provider-keys', async (req, res) => {
    res.json({
      keys: await listProviderKeys(deps.db, req.tenant.id),
      canSave: Boolean(deps.keyBox && deps.providerModels),
    });
  });

  app.put('/provider-keys/:provider', async (req, res) => {
    const { provider } = providerParam.parse(req.params);
    const { apiKey } = providerKeyBody.parse(req.body);
    if (!deps.keyBox || !deps.providerModels) {
      res.status(501).json({
        error: 'provider_keys_not_configured',
        message: 'set KEY_ENCRYPTION_SECRET for the api to save keys',
      });
      return;
    }
    let models;
    try {
      models = await deps.providerModels(provider, apiKey);
    } catch (err) {
      if (!(err instanceof LLMError)) throw err;
      // The provider's own words can quote part of the key, so they go no further than here.
      const refused = err.kind === 'auth';
      res.status(refused ? 400 : 502).json(
        refused
          ? { error: 'key_refused', message: 'The provider refused this key. Nothing was saved.' }
          : {
              error: 'key_unchecked',
              message: "The provider didn't answer, so the key wasn't checked or saved.",
            },
      );
      return;
    }
    if (models.length === 0) {
      res.status(400).json({
        error: 'key_has_no_models',
        message: 'This key works, but it has no chat models. Nothing was saved.',
      });
      return;
    }
    const key = await saveProviderKey(
      deps.db,
      deps.keyBox,
      req.tenant.id,
      provider,
      apiKey,
      models,
    );
    res.json({ key, models: models.length });
  });

  app.delete('/provider-keys/:provider', async (req, res) => {
    const { provider } = providerParam.parse(req.params);
    if (!(await removeProviderKey(deps.db, req.tenant.id, provider))) {
      res.status(404).json({ error: 'not_found' });
      return;
    }
    res.json({ removed: provider });
  });

  const github = (res: express.Response) => {
    if (deps.github) return deps.github;
    res.status(501).json({
      error: 'github_not_configured',
      message: 'set GITHUB_APP_ID and GITHUB_APP_PRIVATE_KEY_PATH for the api',
    });
    return null;
  };

  const githubFailed = (res: express.Response, err: unknown) => {
    if (err instanceof NotInstalledError) {
      res.status(404).json({ error: 'not_found' });
      return;
    }
    if (!(err instanceof GitHubError)) throw err;
    res.status(502).json({ error: 'github_failed', message: err.message });
  };

  app.get('/github/repos', async (req, res) => {
    const gh = github(res);
    if (!gh) return;
    try {
      const links = await listInstallations(deps.db, req.tenant.id);
      const [found, installUrl] = await Promise.all([
        gh.accounts(links.map((l) => l.id)),
        gh.installUrl(),
      ]);
      const accounts = found.map((a, i) => ({ ...a, login: a.login ?? links[i]!.login }));
      const active = accounts.filter((a) => a.status === 'active').map((a) => a.id);
      const repos = await gh.listRepos(active);
      res.json({ accounts, repos, installUrl, canConnect: gh.canConnect });
    } catch (err) {
      githubFailed(res, err);
    }
  });

  const connector = (res: express.Response) => {
    const gh = github(res);
    if (!gh || gh.canConnect) return gh;
    res.status(501).json({
      error: 'github_connect_not_configured',
      message: 'set GITHUB_APP_CLIENT_SECRET for the api to connect GitHub accounts',
    });
    return null;
  };

  app.get('/github/authorize', async (req, res) => {
    const request = definedOnly(githubAuthorizeQuery.parse(req.query));
    const gh = connector(res);
    if (!gh) return;
    try {
      res.json({ url: await gh.authorizeUrl(request) });
    } catch (err) {
      githubFailed(res, err);
    }
  });

  app.post('/github/accounts', async (req, res) => {
    const approval = githubApprovalBody.parse(req.body);
    const gh = connector(res);
    if (!gh) return;
    try {
      const [{ accounts, organizations }, installUrl] = await Promise.all([
        gh.approvedAccounts(approval),
        gh.installUrl(),
      ]);
      const connected: string[] = [];
      const taken: string[] = [];
      for (const account of accounts) {
        const linked = await linkInstallation(deps.db, req.tenant.id, account);
        (linked ? connected : taken).push(account.login);
      }
      res.json({ connected, taken, organizations, installUrl });
    } catch (err) {
      githubFailed(res, err);
    }
  });

  app.delete('/github/accounts/:id', async (req, res) => {
    const { id } = installationParam.parse(req.params);
    if (!(await unlinkInstallation(deps.db, req.tenant.id, id))) {
      res.status(404).json({ error: 'not_found' });
      return;
    }
    res.json({ disconnected: id });
  });

  app.get('/github/repos/:owner/:repo/branches', async (req, res) => {
    const { owner, repo } = repoParams.parse(req.params);
    const gh = github(res);
    if (!gh) return;
    try {
      res.json({
        branches: await gh.listBranches(
          { owner, repo },
          await installationIds(deps.db, req.tenant.id),
        ),
      });
    } catch (err) {
      githubFailed(res, err);
    }
  });

  app.get('/sessions', async (req, res) => {
    const { limit } = listSessionsQuery.parse(req.query);
    res.json({ sessions: await listSessions(deps.db, limit, req.tenant.id) });
  });

  app.get('/sessions/:id', async (req, res) => {
    const { id } = runIdParam.parse(req.params);
    const session = await getSession(deps.db, id, req.tenant.id);
    if (!session) {
      res.status(404).json({ error: 'not_found' });
      return;
    }
    res.json({ session });
  });

  /** The state is written first, so it can't overwrite that of a worker that is already done. */
  const queuePublish = async (job: PublishJobData, tenantId: string): Promise<boolean> => {
    await setPublishState(deps.db, job.sessionId, 'queued', tenantId);
    try {
      await deps.enqueuePublish(job);
      return true;
    } catch (err) {
      console.error(`queueing a publish for session ${job.sessionId} failed`, err);
      await recordPublishError(deps.db, job.sessionId, QUEUE_UNAVAILABLE);
      return false;
    }
  };

  app.post('/sessions/:id/commits/draft', async (req, res) => {
    const { id } = runIdParam.parse(req.params);
    const session = await getSession(deps.db, id, req.tenant.id);
    if (!session) {
      res.status(404).json({ error: 'not_found' });
      return;
    }
    const why = commitRefusal(session);
    if (why) {
      res.status(409).json({ error: 'nothing_to_commit', message: why });
      return;
    }
    res.json({
      message: await draftCommitMessage(
        session,
        () => deps.createLLM?.(session.config, { tenantId: req.tenant.id }) ?? null,
      ),
    });
  });

  app.post('/sessions/:id/commits', async (req, res) => {
    const { id } = runIdParam.parse(req.params);
    const { message } = commitBody.parse(req.body);
    const session = await getSession(deps.db, id, req.tenant.id);
    if (!session) {
      res.status(404).json({ error: 'not_found' });
      return;
    }
    const why = commitRefusal(session);
    if (why) {
      res.status(409).json({ error: 'nothing_to_commit', message: why });
      return;
    }
    const turn = latestWork(session.turns)!.turn!;
    const commit = await createCommit(deps.db, { sessionId: id, turn, message }, req.tenant.id);
    if (!commit) {
      res.status(404).json({ error: 'not_found' });
      return;
    }
    if (session.prNumber) {
      await queuePublish({ sessionId: id, turn, openPullRequest: false }, req.tenant.id);
    }
    res.status(201).json({ commit });
  });

  app.post('/sessions/:id/publish', async (req, res) => {
    const { id } = runIdParam.parse(req.params);
    const session = await getSession(deps.db, id, req.tenant.id);
    if (!session) {
      res.status(404).json({ error: 'not_found' });
      return;
    }
    const refusal = pullRequestRefusal(session);
    if (refusal) {
      res.status(409).json(refusal);
      return;
    }
    const turn = latestWork(session.turns)!.turn!;
    if (!(await queuePublish({ sessionId: id, turn, openPullRequest: true }, req.tenant.id))) {
      res.status(503).json({ error: 'queue_unavailable', message: QUEUE_UNAVAILABLE });
      return;
    }
    res.status(202).json({ session: { ...session, publishState: 'queued' } });
  });

  app.post('/approvals/:id', async (req, res) => {
    const { id } = runIdParam.parse(req.params);
    const { decision } = decisionBody.parse(req.body);
    const result = await decideAndResumeForTenant(
      deps.db,
      id,
      decision === 'deny' ? 'denied' : 'allowed',
      decision === 'allow_turn',
      req.tenant.id,
    );
    if (result) {
      const { approval } = result;
      recordApprovalWait(approval);
      res.json({ approval });
      return;
    }
    const existing = await getApproval(deps.db, id, req.tenant.id);
    res
      .status(existing ? 409 : 404)
      .json(
        existing ? { error: 'already_decided', status: existing.status } : { error: 'not_found' },
      );
  });

  app.post('/sessions/:id/messages', async (req, res) => {
    const { id } = runIdParam.parse(req.params);
    const { message, mode: asked, config: picked } = sendMessageBody.parse(req.body);
    const session = await getSession(deps.db, id, req.tenant.id);
    if (!session) {
      res.status(404).json({ error: 'not_found' });
      return;
    }
    const config = picked && definedOnly(picked);
    const codex = (config ?? session.config).engine === 'codex';
    const mode = asked ?? (codex ? 'auto' : undefined);
    if (codex && mode && APPROVAL_MODES.has(mode)) {
      res.status(400).json(codexRefusal);
      return;
    }
    const why = config && optionRefusal(config, await modelsFor(deps.db, req.tenant.id));
    if (why) {
      res.status(400).json({ error: 'option_unsupported', message: why });
      return;
    }
    const result = await addTurn(deps.db, id, message, mode, carrier(), req.tenant.id, config);
    if (!result.ok) {
      res
        .status(result.reason === 'busy' ? 409 : 404)
        .json(
          result.reason === 'busy'
            ? { error: 'busy', message: 'the agent is still working on the previous message' }
            : { error: 'not_found' },
        );
      return;
    }
    res.status(201).json({ run: result.run });
  });

  app.use((_req, res) => {
    res.status(404).json({ error: 'not_found' });
  });
  app.use(errorHandler);

  return app;
}
