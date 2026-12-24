'use client';

import {
  CircleDot,
  GitPullRequest,
  LoaderCircle,
  MessageSquare,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react';
import { useRef } from 'react';
import { useSeen } from '@/lib/use-seen';

type Kind = 'work' | 'wait' | 'test' | 'pr';
type Lane = {
  name: string;
  now: string;
  icon: LucideIcon;
  tone?: string;
  /** kind, start and end in percent of the axis, label */
  parts: [Kind, number, number, string?][];
};

const LANES: Lane[] = [
  {
    name: 'Team invites',
    now: 'Needs you',
    icon: CircleDot,
    tone: 'wait',
    parts: [
      ['work', 0, 34, 'Building'],
      ['wait', 34, 46],
      ['work', 46, 82, 'Writing tests'],
      ['wait', 82, 100, 'Run tests?'],
    ],
  },
  {
    name: 'Sessions to Postgres',
    now: 'Testing',
    icon: ShieldCheck,
    parts: [
      ['work', 8, 70, 'Moving the session store'],
      ['test', 70, 100],
    ],
  },
  {
    name: 'Split the checkout module',
    now: 'PR open',
    icon: GitPullRequest,
    tone: 'ok',
    parts: [
      ['work', 3, 44, 'Splitting checkout.ts'],
      ['test', 44, 58],
      ['pr', 58, 68, 'PR'],
    ],
  },
  {
    name: 'CSV export for orders',
    now: 'Working',
    icon: LoaderCircle,
    parts: [['work', 38, 100, 'Streaming rows to a file']],
  },
  {
    name: 'How do retries work?',
    now: 'Answered',
    icon: MessageSquare,
    parts: [['work', 20, 34, 'Reading']],
  },
];
const KEY: [Kind, string][] = [
  ['work', 'Working'],
  ['wait', 'Waiting for you'],
  ['test', 'Testing'],
  ['pr', 'Pull request'],
];

export function Lanes() {
  const box = useRef<HTMLDivElement>(null);
  const seen = useSeen(box, { once: true });
  return (
    <>
      <div ref={box} className={`lanes ${seen ? 'go' : ''}`}>
        <div className="lane axis" aria-hidden>
          <span />
          <span className="hours">
            {['8:00', '8:10', '8:20', '8:30', '8:40'].map((t) => (
              <span key={t}>{t}</span>
            ))}
          </span>
          <span>Now</span>
        </div>
        {LANES.map(({ name, now, icon: Icon, tone = 'muted', parts }) => (
          <div key={name} className="lane">
            <span className="cut">{name}</span>
            <span className="track">
              {parts.map(([kind, from, to, label]) => (
                <i
                  key={from}
                  className={kind}
                  style={{ left: `${from}%`, width: `calc(${to - from}% - 2px)` }}
                >
                  {label}
                </i>
              ))}
            </span>
            <span className={`now ${tone}`}>
              <Icon size={16} className={Icon === LoaderCircle ? 'spin' : undefined} />
              {now}
            </span>
          </div>
        ))}
      </div>
      <div className="key">
        {KEY.map(([kind, label]) => (
          <span key={kind}>
            <i className={kind} />
            {label}
          </span>
        ))}
      </div>
    </>
  );
}
