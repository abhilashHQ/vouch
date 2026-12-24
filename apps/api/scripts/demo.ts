/**
 * The real API on an in-memory Postgres with a scripted worker, for working on the web app without
 * Docker, a model key or GitHub. Every state the UI can show is seeded as a chat; new chats and
 * replies run a script. Approvals, stop, commits and publishing go through the real endpoints;
 * publishing stops at a fake that only writes the database.
 */
import { setTimeout as sleep } from 'node:timers/promises';
import {
  appendRunEvents,
  cancelRun,
  completeRun,
  createCommit,
  createSession,
  DEFAULT_TENANT_ID,
  ensureDefaultKey,
  findApproval,
  getSessionGlobal,
  linkInstallation,
  recordCommitSha,
  recordPublishError,
  recordPullRequest,
  recordPush,
  recordTestCommand,
  runs,
  setPublishState,
  suspendRun,
  addTurn,
  type CompleteRunInput,
  type NewRunEvent,
  type Run,
  type RunMode,
} from '@tarebox/db';
import { claimRun, sql, testDb } from '@tarebox/db/testing';
import { createMockProvider } from '@tarebox/llm';
import type { LiveMessage, PublishJobData } from '@tarebox/queue';
import { createApp } from '../src/app.ts';
import { fakeLive } from '../test/fake-live.ts';

const PORT = Number(process.env.PORT ?? 3001);
const KEY = process.env.DEFAULT_TENANT_API_KEY;
if (!KEY) throw new Error('set DEFAULT_TENANT_API_KEY, the same value the web app uses');

const T = DEFAULT_TENANT_ID;
const SHOP = 'https://github.com/acme/storefront';
const MAILER = 'https://github.com/acme/mailer';
const HOUR = 3600_000;

const db = await testDb();
await ensureDefaultKey(db, KEY);
const live = fakeLive();
const say = (run: Run, message: LiveMessage) => live.publish(run.id, message);

const file = (path: string, rows: string[], from = 0) => {
  const added = rows.filter((r) => r.startsWith('+')).length;
  const removed = rows.filter((r) => r.startsWith('-')).length;
  const same = rows.length - added - removed;
  const head = from
    ? `index 1111111..2222222 100644\n--- a/${path}\n`
    : 'new file mode 100644\nindex 0000000..2222222\n--- /dev/null\n';
  return `diff --git a/${path} b/${path}\n${head}+++ b/${path}\n@@ -${from},${same + removed} +${from || 1},${same + added} @@\n${rows.join('\n')}\n`;
};

const INVITES = [
  file('src/invites/create.ts', [
    '+import { randomBytes } from "node:crypto"',
    '+import { sha256 } from "../crypto"',
    '+import { db } from "../db"',
    '+import { sendInvite } from "../email"',
    '+',
    '+const WEEK = 7 * 24 * 60 * 60 * 1000',
    '+',
    '+export async function createInvite(teamId: string, email: string) {',
    '+  const token = randomBytes(32).toString("base64url")',
    '+  await db.query(',
    '+    "insert into team_invites (team_id, email, token_hash, expires_at) values ($1, $2, $3, $4)",',
    '+    [teamId, email, sha256(token), new Date(Date.now() + WEEK)],',
    '+  )',
    '+  await sendInvite(email, token)',
    '+}',
  ]),
  file('src/invites/accept.ts', [
    '+import { sha256 } from "../crypto"',
    '+',
    '+// Claiming and joining share a transaction, so a link works once.',
    '+export async function acceptInvite(token: string, userId: string) {',
    '+  return db.transaction((tx) => claimInvite(tx, sha256(token), userId))',
    '+}',
  ]),
  file(
    'src/routes/teams.ts',
    [
      ' teams.get("/:id/members", listMembers)',
      '-teams.post("/:id/members", requireOwner, addMemberDirectly)',
      '+teams.post("/:id/invites", requireOwner, async (req, res) => {',
      '+  await createInvite(req.params.id, req.body.email)',
      '+  res.status(201).end()',
      '+})',
      ' ',
      ' export default teams',
    ],
    24,
  ),
  file('db/migrations/0043_team_invites.sql', [
    '+create table team_invites (',
    '+  id uuid primary key default gen_random_uuid(),',
    '+  token_hash text not null unique,',
    '+  expires_at timestamptz not null',
    '+);',
  ]),
  file('app/settings/team/invite-form.tsx', [
    '+export function InviteForm({ teamId }: { teamId: string }) {',
    '+  return <Input name="email" type="email" label="Work email" required />',
    '+}',
  ]),
  file('src/invites/invites.test.ts', [
    '+it("rejects a link after 7 days", async () => {',
    '+  clock.tick("8d")',
    '+  expect(await acceptInvite(token, "user_2")).toBeNull()',
    '+})',
  ]),
].join('');

type Call = { name: string; args: Record<string, unknown>; output: string; isError?: boolean };
const READS: Call[] = [
  {
    name: 'grep',
    args: { pattern: 'memberRole', path: 'src' },
    output: 'src/teams/members.ts:14\nsrc/teams/roles.ts:3\nsrc/routes/teams.ts:25',
  },
  {
    name: 'glob',
    args: { pattern: 'src/email/*.ts' },
    output: 'src/email/index.ts\nsrc/email/send.ts',
  },
  {
    name: 'view_file',
    args: { path: 'src/teams/members.ts' },
    output: '1  import { db } from "../db"',
  },
  {
    name: 'view_file',
    args: { path: 'src/routes/teams.ts' },
    output: '24  teams.get("/:id/members", listMembers)',
  },
];
const EDITS: Call[] = [
  {
    name: 'create_file',
    args: {
      path: 'src/invites/create.ts',
      content: 'import { randomBytes } from "node:crypto"\n\nconst WEEK = 7 * 24 * 60 * 60 * 1000',
    },
    output: 'created src/invites/create.ts',
  },
  {
    name: 'create_file',
    args: { path: 'src/invites/accept.ts', content: 'export async function acceptInvite() {}' },
    output: 'created src/invites/accept.ts',
  },
  {
    name: 'str_replace_edit',
    args: {
      path: 'src/routes/teams.ts',
      old_str: 'teams.post("/:id/members", requireOwner, addMemberDirectly)',
      new_str:
        'teams.post("/:id/invites", requireOwner, async (req, res) => {\n  await createInvite(req.params.id, req.body.email)\n})',
    },
    output: 'edited src/routes/teams.ts',
  },
  {
    name: 'create_file',
    args: { path: 'db/migrations/0043_team_invites.sql', content: 'create table team_invites ();' },
    output: 'created db/migrations/0043_team_invites.sql',
  },
];
const COMMAND: Call = {
  name: 'run_command',
  args: { command: 'pnpm test src/invites' },
  output: ' ✓ src/invites/invites.test.ts (14)\n\n Tests  14 passed (14)',
};
const DENIED =
  "The user did not approve this run_command call. Don't retry it as is. Take another approach, or reply and ask them what they want.";

const PLAN = `Here's how I'd build it:

1. A table for invites that stores only a hash of each link
2. Create and accept, where each link works once
3. An owner-only API route and a form in team settings
4. Tests for expiry, reuse and permissions

Say the word and I'll build it.`;
const DONE =
  'Invites work end to end. Owners send them from team settings, and a link stops working after 7 days or one use.';

let clock = 0;
const event = (seq: number, step: number, call: Call): NewRunEvent => ({
  seq,
  step,
  type: 'tool',
  data: {
    name: call.name,
    args: call.args,
    isError: !!call.isError,
    durationMs: 40 + seq * 7,
    output: call.output,
  },
});
const thought = (
  seq: number,
  step: number,
  text: string,
  stopReason = 'tool_use',
  extra = {},
): NewRunEvent => ({
  seq,
  step,
  type: 'llm',
  data: {
    text,
    stopReason,
    latencyMs: 2100,
    usage: { inputTokens: 9100, outputTokens: 310, cacheReadTokens: 4000 },
    ...extra,
  },
});
const trace = (calls: Call[], reply?: string): NewRunEvent[] => [
  thought(0, 1, "I'll look at how members and email work today."),
  ...calls.map((c, i) => event(i + 1, i + 1, c)),
  ...(reply ? [thought(calls.length + 1, calls.length + 1, reply, 'end')] : []),
];

const usage = (n: number) => ({
  steps: n,
  inputTokens: 184_000,
  outputTokens: 9200,
  cacheReadTokens: 121_000,
});
const TIMINGS = [
  { phase: 'clone', ms: 1800 },
  { phase: 'sandbox', ms: 900 },
  { phase: 'install', ms: 6400 },
  { phase: 'agent', ms: 338_200 },
  { phase: 'diff', ms: 120 },
  { phase: 'verifySandbox', ms: 3300 },
  { phase: 'verify', ms: 21_400 },
];
const PASS = {
  command: 'pnpm test',
  exitCode: 0,
  ms: 21_400,
  clean: true,
  passed: 162,
  failed: 0,
  skipped: 0,
};
const FAIL_LOG = `$ pnpm test

 ✗ src/routes/teams.test.ts
   members can't add people directly
     expected 404, got 201
   owner sees pending invites
     expected 2, got 0

 Tests  2 failed | 160 passed (162)
 Time   21.4 s`;

const ok = (over: Partial<CompleteRunInput> = {}): CompleteRunInput => ({
  status: 'succeeded',
  summary: DONE,
  diff: INVITES,
  checks: [],
  verify: PASS,
  timings: TIMINGS,
  ...usage(9),
  ...over,
});
const broke = (
  failureKind: string,
  failureDetail: string,
  over: Partial<CompleteRunInput> = {},
): CompleteRunInput => ({
  status: 'error',
  failureKind,
  failureDetail,
  timings: TIMINGS.slice(0, 4),
  ...usage(6),
  ...over,
});

type Turn = {
  task: string;
  mode?: RunMode;
  calls?: Call[];
  end?: CompleteRunInput;
  /** Leaves the turn in flight and says what the screen should be showing. */
  hold?: (run: Run, attempt: number) => Promise<void> | void;
};
type Seed = {
  title: string;
  repo?: string | null;
  provider?: string;
  turns: Turn[];
  after?: (id: string) => Promise<void>;
};

const PLANNED: Turn = {
  task: 'Add team invites. Owners invite people by email, and links expire after 7 days. Plan it first.',
  mode: 'plan',
  calls: READS,
  end: {
    status: 'succeeded',
    summary: PLAN,
    diff: '',
    checks: [],
    timings: TIMINGS.slice(0, 4),
    ...usage(4),
  },
};
const build = (over: Partial<Turn>): Turn[] => [
  PLANNED,
  { task: 'Good. Build it.', mode: 'edits', calls: [...EDITS, COMMAND], ...over },
];
const commit = async (id: string, message: string, sha?: string) => {
  const row = await createCommit(db, { sessionId: id, turn: 2, message }, T);
  if (sha) await recordCommitSha(db, row!.id, sha);
};
const opened = (n: number) => async (id: string) => {
  await commit(
    id,
    'Add team invites with links that expire in 7 days',
    '9c41e07aa1b2c3d4e5f60718293a4b5c6d7e8f90',
  );
  await recordPush(db, id, {
    branch: `tarebox/team-invites-${id.slice(0, 8)}`,
    pushedTurn: 2,
    pushedSha: '9c41e07',
  });
  await recordPullRequest(db, id, { prNumber: n, prUrl: `${SHOP}/pull/${n}` });
  await setPublishState(db, id, 'pushed', T);
};
const secret = [
  {
    kind: 'secret' as const,
    severity: 'block' as const,
    file: '.env.production',
    message:
      '.env.production is an environment file, which usually holds secrets; ask Tarebox to remove it from the change',
  },
];
const warnings = [
  {
    kind: 'test_rewrite' as const,
    severity: 'warn' as const,
    file: 'src/routes/teams.test.ts',
    message:
      'src/routes/teams.test.ts: 6 existing test lines were changed or removed; check the tests still test what they did',
  },
  {
    kind: 'large_file' as const,
    severity: 'warn' as const,
    file: 'public/team.mp4',
    message: 'public/team.mp4 adds 4.2 MB',
  },
];

const SEEDS: Seed[] = [
  { title: 'Queued', turns: [{ task: 'Add CSV export to the orders page', hold: () => {} }] },
  {
    title: 'Working',
    turns: build({
      calls: EDITS.slice(0, 3),
      hold: (run, attempt) => {
        say(run, { kind: 'phase', attempt, phase: 'agent' });
        say(run, {
          kind: 'tool',
          attempt,
          step: 5,
          name: 'create_file',
          args: { path: 'app/settings/team/invite-form.tsx' },
        });
      },
    }),
  },
  {
    title: 'Installing',
    turns: [
      {
        task: 'Add an audit log for admins',
        calls: [],
        hold: (run, attempt) =>
          say(run, {
            kind: 'phase',
            attempt,
            phase: 'setup',
            detail: 'pnpm install --frozen-lockfile',
          }),
      },
    ],
  },
  {
    title: 'Retrying',
    turns: build({
      calls: EDITS,
      hold: (run, attempt) => {
        say(run, { kind: 'phase', attempt, phase: 'agent' });
        say(run, {
          kind: 'retry',
          attempt,
          retry: { n: 1, of: 5, kind: 'overloaded', status: 529, delayMs: 6000 },
        });
      },
    }),
  },
  {
    title: 'Testing',
    turns: build({
      hold: async (run, attempt) => {
        await recordTestCommand(db, run, 'pnpm test');
        say(run, { kind: 'phase', attempt, phase: 'verify' });
      },
    }),
  },
  {
    title: 'Waiting for approval',
    turns: build({ calls: EDITS, hold: (run, attempt) => park(run, attempt, 7, COMMAND) }),
  },
  {
    title: 'Waiting to edit',
    turns: [
      {
        task: 'Rename the members route',
        mode: 'confirm',
        calls: READS,
        hold: (run, attempt) => park(run, attempt, 3, EDITS[2]!),
      },
    ],
  },
  {
    title: 'Denied',
    turns: build({
      calls: [...EDITS, { ...COMMAND, isError: true, output: DENIED }],
      end: ok({
        summary:
          "I haven't run the new tests, so treat this as unchecked. Tell me to run them when you're ready.",
      }),
    }),
  },
  { title: 'Passed', turns: build({ end: ok() }) },
  {
    title: 'Passed, skipped and in the box',
    turns: build({ end: ok({ verify: { ...PASS, clean: false, passed: 1480, skipped: 12 } }) }),
  },
  {
    title: 'Passed, no counts',
    turns: build({
      end: ok({ verify: { command: 'make check', exitCode: 0, ms: 4100, clean: true } }),
    }),
  },
  { title: 'Never tested', turns: build({ end: (({ verify: _, ...rest }) => rest)(ok()) }) },
  { title: 'Warnings', turns: build({ end: ok({ checks: warnings }) }) },
  { title: 'PR opened', turns: build({ end: ok() }), after: opened(128) },
  {
    title: 'PR opening',
    turns: build({ end: ok() }),
    after: async (id) => {
      await commit(id, 'Add team invites');
      await setPublishState(db, id, 'pushing', T);
    },
  },
  {
    title: 'Publish failed',
    turns: build({ end: ok() }),
    after: async (id) => {
      await commit(id, 'Add team invites');
      await recordPublishError(
        db,
        id,
        'GitHub refused the push: the app no longer has access to acme/storefront',
      );
    },
  },
  {
    title: 'Committed, no PR',
    turns: build({ end: ok() }),
    after: (id) => commit(id, 'Add team invites\n\nLinks expire after 7 days and work once.'),
  },
  {
    title: 'Tests failed',
    turns: build({
      end: broke('tests_failed', FAIL_LOG, {
        status: 'failed',
        diff: INVITES,
        checks: [],
        verify: { ...PASS, exitCode: 1, passed: 160, failed: 2 },
        summary:
          'Two older tests still expect the route I replaced. I can update them, or keep the old route next to the new one. Which do you want?',
        timings: TIMINGS,
      }),
    }),
  },
  {
    title: 'Blocked by checks',
    turns: build({
      end: ok({
        diff: file('.env.production', ['+EMAIL_API_KEY=example-not-a-real-key']) + INVITES,
        checks: secret,
      }),
    }),
  },
  {
    title: 'Stopped',
    turns: build({
      calls: EDITS.slice(0, 2),
      hold: (run) => cancelRun(db, run.id, T).then(() => {}),
    }),
  },
  {
    title: 'Token limit',
    turns: build({
      end: broke(
        'budget',
        'the turn used its token budget (2000000 tokens); its changes so far are kept',
        { status: 'failed', diff: INVITES, checks: [] },
      ),
    }),
  },
  {
    title: 'Model error',
    turns: build({ end: broke('llm_overloaded', '529 overloaded_error: Overloaded') }),
  },
  {
    title: 'Branch moved',
    turns: build({ end: broke('apply_failed', 'error: patch failed: src/routes/teams.ts:24') }),
  },
  {
    title: 'Out of disk',
    turns: build({
      end: broke('disk_limit', 'the sandbox was stopped because it wrote more than 2 GB'),
    }),
  },
  { title: 'Plan only', repo: MAILER, turns: [PLANNED] },
  {
    title: 'No repo',
    repo: null,
    provider: 'codex',
    turns: [
      {
        task: 'How do retries with jitter work?',
        calls: [],
        end: {
          status: 'succeeded',
          summary:
            'Each retry waits a **random** time up to a cap that doubles:\n\n```ts\nconst wait = Math.random() * Math.min(cap, base * 2 ** attempt) // full jitter\n```\n\n| attempt | cap |\n| --- | --- |\n| 1 | 200 ms |\n| 2 | 400 ms |\n\nSpreading the waits keeps clients from retrying at the same moment.',
          ...usage(1),
        },
      },
    ],
  },
  {
    title:
      'A very long title that keeps going so the sidebar and the header both have to cut it off somewhere',
    repo: 'https://github.com/a-rather-long-organisation-name/an-even-longer-repository-name-here',
    turns: build({ end: ok() }),
  },
];

async function claim(run: Run) {
  return (await claimRun(db, run.id, 'demo', 24 * HOUR))!.attempt;
}

async function park(run: Run, attempt: number, step: number, call: Call) {
  const row = await suspendRun(db, run.id, attempt, {
    step,
    callId: `call-${step}`,
    tool: call.name,
    args: call.args,
  });
  if (row)
    say(run, {
      kind: 'approval',
      attempt,
      approval: { id: row.id, tool: call.name, args: call.args, status: 'pending' },
    });
}

const seeded = new Set<string>();

async function seed({ title, repo = SHOP, provider = 'anthropic', turns, after }: Seed) {
  const [first, ...rest] = turns;
  const { session, run } = await createSession(
    db,
    {
      message: first!.task,
      ...(repo ? { repoUrl: repo, baseRef: 'main' } : {}),
      config: provider === 'codex' ? { engine: 'codex' } : { provider },
      mode: first!.mode ?? 'edits',
    },
    T,
  );
  await db.execute(sql`update sessions set title = ${title} where id = ${session.id}`);
  let current = run;
  for (const [i, turn] of [first!, ...rest].entries()) {
    if (i > 0) {
      const next = await addTurn(db, session.id, turn.task, turn.mode, undefined, T);
      if (!next.ok) throw new Error(`${title}: ${next.reason}`);
      current = next.run;
    }
    seeded.add(current.id);
    if (!turn.calls) continue;
    const attempt = await claim(current);
    await appendRunEvents(
      db,
      current.id,
      attempt,
      turn.calls.length ? trace(turn.calls, turn.end?.summary) : [],
    );
    if (turn.end) {
      if (turn.end.verify) await recordTestCommand(db, current, turn.end.verify.command);
      await completeRun(db, current.id, attempt, turn.end);
      await db.execute(
        sql`update runs set started_at = finished_at - interval '340 seconds' where id = ${current.id}`,
      );
    }
    await turn.hold?.(current, attempt);
  }
  await after?.(session.id);
  clock += 17 * 60_000;
  await db.execute(
    sql`update sessions set updated_at = now() - make_interval(secs => ${clock / 1000}) where id = ${session.id}`,
  );
}

/** Plays a new turn: read, edit, ask to run the tests when the mode needs it, verify, reply. */
async function play(run: Run) {
  const attempt = await claim(run);
  const resumed = attempt > 1;
  const gone = async () => {
    const [row] = await db
      .select({ status: runs.status })
      .from(runs)
      .where(sql`${runs.id} = ${run.id}`);
    return row?.status !== 'running';
  };
  const calls = !run.repoUrl
    ? []
    : run.mode === 'plan'
      ? READS
      : [...READS.slice(0, 2), EDITS[2]!, ...EDITS.toSpliced(2, 1), COMMAND];
  say(run, { kind: 'phase', attempt, phase: 'agent' });
  let allowAll = run.mode === 'auto';
  let denied = false;
  for (const [i, planned] of calls.entries()) {
    const step = i + 1;
    let call = planned;
    const asks =
      (call.name === 'run_command' && run.mode !== 'auto') ||
      (run.mode === 'confirm' && EDITS.includes(call));
    if (asks && !allowAll) {
      const known = await findApproval(db, run.id, step, `call-${step}`);
      if (!known) return park(run, attempt, step, call);
      if (known.forTurn) allowAll = true;
      say(run, {
        kind: 'approval',
        attempt,
        approval: { id: known.id, tool: call.name, args: call.args, status: known.status },
      });
      if (known.status !== 'allowed') {
        call = { ...call, isError: true, output: DENIED };
        denied = true;
      }
    }
    say(run, { kind: 'tool', attempt, step, name: call.name, args: call.args });
    await sleep(resumed ? 60 : 500);
    if (await gone()) return;
    const e = event(step, step, call);
    await appendRunEvents(db, run.id, attempt, [e]);
    say(run, { kind: 'event', attempt, event: { ...e, createdAt: new Date().toISOString() } });
  }
  const reply = !run.repoUrl
    ? 'Sure. Here is the short answer.'
    : run.mode === 'plan'
      ? PLAN
      : denied
        ? "I skipped what you denied. Tell me how you'd rather do it."
        : DONE;
  const step = calls.length + 1;
  for (let at = 0; at < reply.length; at += 24) {
    say(run, { kind: 'text', attempt, step, offset: at, text: reply.slice(at, at + 24) });
    await sleep(25);
  }
  const last = thought(step, step, reply, 'end');
  await appendRunEvents(db, run.id, attempt, [last]);
  say(run, { kind: 'event', attempt, event: { ...last, createdAt: new Date().toISOString() } });

  const works = run.repoUrl && run.mode !== 'plan';
  if (works) {
    await recordTestCommand(db, run, 'pnpm test');
    say(run, { kind: 'phase', attempt, phase: 'verify' });
    await sleep(2500);
    if (await gone()) return;
  }
  // Each turn's diff differs, so a reply after a commit has something new to commit.
  const note = file(`docs/turn-${run.turn}.md`, [`+Turn ${run.turn}`]);
  const fails = /fail/i.test(run.task);
  await completeRun(
    db,
    run.id,
    attempt,
    !works
      ? {
          status: 'succeeded',
          summary: reply,
          ...(run.repoUrl ? { diff: '', checks: [] } : {}),
          ...usage(calls.length),
        }
      : fails
        ? broke('tests_failed', FAIL_LOG, {
            status: 'failed',
            diff: INVITES + note,
            checks: [],
            verify: { ...PASS, exitCode: 1, passed: 160, failed: 2 },
            summary: reply,
          })
        : ok({ summary: reply, diff: INVITES + note }),
  );
  say(run, { kind: 'end', attempt });
}

async function publish({ sessionId }: PublishJobData) {
  await setPublishState(db, sessionId, 'pushing', T);
  await sleep(2000);
  const session = (await getSessionGlobal(db, sessionId))!;
  for (const [i, c] of session.commits.entries()) {
    if (!c.sha) await recordCommitSha(db, c.id, `${i + 1}`.padEnd(7, 'a').padEnd(40, '0'));
  }
  await recordPush(db, sessionId, {
    branch: `tarebox/demo-${sessionId.slice(0, 8)}`,
    pushedTurn: session.turns.length,
    pushedSha: 'aaaaaaa',
  });
  if (!session.prNumber)
    await recordPullRequest(db, sessionId, { prNumber: 41, prUrl: `${SHOP}/pull/41` });
  await setPublishState(db, sessionId, 'pushed', T);
  console.log(`publish ${sessionId} (faked, nothing left this machine)`);
}

for (const s of SEEDS) await seed(s);
await linkInstallation(db, T, { id: 1, login: 'acme' });

let drafts = 0;
const repos = [
  ['storefront', true],
  ['mailer', true],
  ['docs', false],
] as const;
const app = createApp({
  db,
  enqueuePublish: (job) => {
    void publish(job);
    return Promise.resolve();
  },
  createLLM: () => {
    const mock = createMockProvider(() => ({
      content: [{ type: 'text', text: 'Add team invites with links that expire in 7 days' }],
    }));
    return {
      ...mock,
      complete: async (request) => {
        console.log(`draft ${++drafts}`);
        await sleep(900);
        return mock.complete(request);
      },
    };
  },
  github: {
    canConnect: true,
    accounts: (ids) =>
      Promise.resolve(
        ids.map((id) => ({
          id,
          login: 'acme',
          status: 'active' as const,
          manageUrl: `https://github.com/settings/installations/${id}`,
        })),
      ),
    authorizeUrl: ({ redirectUri, state }) =>
      Promise.resolve(`${redirectUri}?${new URLSearchParams({ code: 'demo', state }).toString()}`),
    approvedAccounts: () =>
      Promise.resolve({ accounts: [{ id: 1, login: 'acme' }], organizations: [] }),
    listRepos: (ids) =>
      Promise.resolve(
        (ids.length ? repos : []).map(([name, isPrivate]) => ({
          owner: 'acme',
          name,
          fullName: `acme/${name}`,
          url: `https://github.com/acme/${name}`,
          private: isPrivate,
          defaultBranch: 'main',
          pushedAt: new Date(Date.now() - 5 * HOUR).toISOString(),
        })),
      ),
    listBranches: () => Promise.resolve(['main', 'next', 'fix/cart-total']),
    installUrl: () => Promise.resolve('https://github.com/apps/tarebox-demo/installations/new'),
  },
  ready: () => Promise.resolve({ db: true }),
  live: () => live.reader(),
});
app.listen(PORT, '127.0.0.1', () => console.log(`demo api on :${PORT}, ${SEEDS.length} chats`));

const playing = new Set<string>();
for (;;) {
  const queued = await db
    .select()
    .from(runs)
    .where(sql`${runs.status} = 'queued'`);
  for (const run of queued) {
    // Seeded queued chats stay queued; a seeded wait that got an answer plays on.
    if (playing.has(run.id) || (seeded.has(run.id) && run.attempt === 0)) continue;
    playing.add(run.id);
    void play(run)
      .catch((err: unknown) => console.error(err))
      .finally(() => playing.delete(run.id));
  }
  await sleep(300);
}
