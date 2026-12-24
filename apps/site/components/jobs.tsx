'use client';

import {
  ArrowRight,
  CircleCheck,
  MessageSquare,
  RotateCcwClock,
  UserPlus,
  type LucideIcon,
} from 'lucide-react';
import { type KeyboardEvent, type ReactNode, useCallback, useRef, useState } from 'react';
import { useScene } from '@/lib/use-scene';
import { Mark } from './mark';

type Job = {
  name: string;
  ask: string;
  reply: string;
  files: string[];
  result: string;
  picture: ReactNode;
};

function Window({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <div className="window">
      <header>
        {title}
        {note && <span>{note}</span>}
      </header>
      {children}
    </div>
  );
}

const PEOPLE = [
  ['P', 'Priya', 'Owner'],
  ['M', 'Marcus', 'Member'],
  ['J', 'jo@acme.dev', 'Expires in 7 days'],
];
const PARTS: [string, number][] = [
  ['cart.ts', 420],
  ['payment.ts', 610],
  ['confirm.ts', 370],
];
const EVENTS: [string, string, LucideIcon, string][] = [
  ['evt_81', 'Order fulfilled', CircleCheck, 'ok'],
  ['evt_81', 'Repeat, skipped', RotateCcwClock, 'wait'],
  ['evt_82', 'Order fulfilled', CircleCheck, 'ok'],
  ['evt_81', 'Repeat, skipped', RotateCcwClock, 'wait'],
];

const JOBS: Job[] = [
  {
    name: 'Build a feature',
    ask: 'Add team invites. Owners invite people by email, and links expire after 7 days.',
    reply:
      'Invites work end to end: the table, the API, the email and the form in team settings. Each link works once, and I only store its hash.',
    files: ['src/invites', 'src/routes/teams.ts', 'db/migrations', 'app/settings/team'],
    result: '14 new tests',
    picture: (
      <Window title="Team" note="3 people">
        {PEOPLE.map(([initial, name, role]) => (
          <div key={name} className="line">
            <span className="avatar">{initial}</span>
            <span className="grow">{name}</span>
            <span className="muted">{role}</span>
          </div>
        ))}
        <div className="invite">
          <span className="field">Work email</span>
          <span className="btn pri">
            <UserPlus size={16} />
            Send invite
          </span>
        </div>
      </Window>
    ),
  },
  {
    name: 'Run a migration',
    ask: 'Move sessions from Redis to Postgres without logging anyone out.',
    reply:
      'Sessions now go to both stores, and reads try Postgres first. Once the old ones expire, a follow-up can drop Redis.',
    files: ['src/session/store.ts', 'src/session/postgres.ts', 'db/migrations'],
    result: '9 new tests',
    picture: (
      <Window title="Rollout" note="Nobody signed out">
        <div className="phases muted">
          <span />
          <span>Before</span>
          <span>Now</span>
          <span>Follow-up</span>
        </div>
        <div className="phases">
          <b>Redis</b>
          <i className="old" />
        </div>
        <div className="phases">
          <b>Postgres</b>
          <i className="new" />
        </div>
        <p className="muted">Both stores stay in step until the last Redis session expires.</p>
      </Window>
    ),
  },
  {
    name: 'Restructure a module',
    ask: 'Split checkout.ts, it’s 1,400 lines. Don’t change what it does.',
    reply:
      'It’s now cart, payment and confirmation. The exports stayed the same, so nothing that imports it had to change.',
    files: ['src/checkout/cart.ts', 'src/checkout/payment.ts', 'src/checkout/confirm.ts'],
    result: 'Same tests, still passing',
    picture: (
      <div className="split">
        <div className="block whole">
          <span className="mono">checkout.ts</span>
          <b>1,400</b>
        </div>
        <ArrowRight size={16} />
        <div className="parts">
          {PARTS.map(([name, lines]) => (
            <div key={name} className="block" style={{ flex: lines }}>
              <span className="mono">{name}</span>
              <b>{lines}</b>
            </div>
          ))}
        </div>
      </div>
    ),
  },
  {
    name: 'Track down a bug',
    ask: 'Orders get fulfilled twice when Stripe retries a webhook.',
    reply:
      'The handler never checked whether it had seen an event before. It now records the event id first and skips repeats.',
    files: ['src/webhooks/stripe.ts', 'src/webhooks/claim.ts', 'db/migrations'],
    result: '1 regression test',
    picture: (
      <Window title="Webhook events" note="After the fix">
        {EVENTS.map(([id, outcome, Icon, tone], i) => (
          <div key={i} className="line">
            <Icon size={16} className={tone} />
            <span className="mono grow">{id}</span>
            <span className={tone}>{outcome}</span>
          </div>
        ))}
      </Window>
    ),
  },
  {
    name: 'Explain the code',
    ask: 'How do retries work in the mailer?',
    reply:
      'Failed sends go back on the queue with a delay that doubles each time, up to 6 tries. After that they land in the dead letter table, and nothing reads it yet.',
    files: ['src/queue/retry.ts', 'src/queue/worker.ts', 'src/send.ts'],
    result: 'Nothing changed',
    picture: (
      <Window title="Delay before each retry">
        <div className="bars">
          {[1, 2, 4, 8, 16, 32].map((s) => (
            <div key={s}>
              <span>{s}s</span>
              <i style={{ height: s * 4 }} />
            </div>
          ))}
        </div>
      </Window>
    ),
  },
];

export function Jobs() {
  const [on, setOn] = useState(0);
  const velvet = useRef<HTMLDivElement>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const mount = useCallback(
    (el: HTMLElement, first: number) =>
      import('@/lib/scenes/weights').then(({ mountWeights }) => mountWeights(el, first, setOn)),
    [],
  );
  useScene(velvet, on, mount);

  const move = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (on + step + JOBS.length) % JOBS.length;
    setOn(next);
    (tabs.current?.children[next] as HTMLElement | undefined)?.focus();
  };

  const job = JOBS[on]!;
  const Result = job.result === 'Nothing changed' ? MessageSquare : CircleCheck;
  return (
    <>
      <div className="case">
        <div ref={velvet} className="velvet" aria-hidden />
        <div ref={tabs} className="tabs" role="tablist" aria-label="Example jobs" onKeyDown={move}>
          {JOBS.map((j, i) => (
            <button
              key={j.name}
              type="button"
              role="tab"
              id={`job-${i}`}
              aria-selected={i === on}
              aria-controls="job"
              tabIndex={i === on ? 0 : -1}
              onClick={() => setOn(i)}
            >
              {j.name}
            </button>
          ))}
        </div>
      </div>
      <div className="job" role="tabpanel" id="job" aria-labelledby={`job-${on}`}>
        <div className="talk">
          <p className="say">{job.ask}</p>
          <div className="who">
            <span className="tile">
              <Mark size={16} />
            </span>
            Tarebox
          </div>
          <p>{job.reply}</p>
          <div className="files mono">
            {job.files.map((f) => (
              <span key={f}>{f}</span>
            ))}
          </div>
          <div className="result">
            <Result size={16} className={Result === CircleCheck ? 'ok' : 'faint'} />
            {job.result}
          </div>
        </div>
        <div className="picture" aria-hidden>
          {job.picture}
        </div>
      </div>
    </>
  );
}
