'use client';

import { ArrowRight, Check, Cpu, Server, X, type LucideIcon } from 'lucide-react';
import { useEffect, useReducer, useRef } from 'react';
import { useSeen } from '@/lib/use-seen';

const WORK = [
  'Search for team roles',
  'Read src/teams/members.ts',
  'Read src/email/send.ts',
  'Create the invites table',
  'Write create.ts',
  'Write accept.ts',
  'Add the API route',
  'Build the settings form',
  'Write the tests',
  'Run pnpm test src/invites',
  'Fix the expiry check',
  'Run pnpm test src/invites',
];
type Part = 'host' | 'model';
const UNITS: { part: Part; index: number; name: string; icon: LucideIcon }[] = [
  { part: 'host', index: 0, name: 'Machine A', icon: Server },
  { part: 'host', index: 1, name: 'Machine B', icon: Server },
  { part: 'model', index: 0, name: 'Main model', icon: Cpu },
  { part: 'model', index: 1, name: 'Backup model', icon: Cpu },
];
const WORDS = {
  host: { dead: 'Gone', on: 'Working', wake: 'Taking over', idle: 'Standing by' },
  model: { dead: 'Down', on: 'Answering', wake: 'Switching', idle: 'Standing by' },
};

type Line = { id: number; text: string; tone: 'ok' | 'bad' | 'wait' };
type Rig = { step: number; host: number; model: number; down: Part | null; log: Line[] };
type Action = 'step' | Part | 'recover';

const nameOf = (rig: Rig, part: Part) =>
  UNITS.find((u) => u.part === part && u.index === rig[part])!.name;
const say = (log: Line[], text: string, tone: Line['tone'] = 'ok') =>
  [{ id: (log[0]?.id ?? 0) + 1, text, tone }, ...log].slice(0, 6);

function reduce(rig: Rig, action: Action): Rig {
  if (action === 'step') {
    if (rig.down) return rig;
    if (rig.step === WORK.length) return { ...rig, step: 0, log: [] };
    return { ...rig, step: rig.step + 1, log: say(rig.log, WORK[rig.step]!) };
  }
  if (action === 'recover') {
    if (!rig.down) return rig;
    const next = { ...rig, [rig.down]: 1 - rig[rig.down], down: null };
    const text =
      rig.down === 'host'
        ? `${nameOf(next, 'host')} resumed at step ${rig.step + 1}`
        : `Switched models at step ${rig.step + 1}`;
    return { ...next, log: say(rig.log, text, 'wait') };
  }
  if (rig.down) return rig;
  // A finished job has nothing left to resume, so the drill starts from the middle of it.
  const step = rig.step === WORK.length ? 7 : rig.step;
  const text = `${nameOf(rig, action)} ${action === 'host' ? 'died' : 'stopped answering'}`;
  return { ...rig, step, down: action, log: say(rig.log, text, 'bad') };
}

const START: Rig = {
  step: 5,
  host: 0,
  model: 0,
  down: null,
  log: WORK.slice(0, 5).reduce<Line[]>((log, w) => say(log, w), []),
};
const ICONS = { ok: Check, bad: X, wait: ArrowRight };

export function Rig() {
  const [rig, act] = useReducer(reduce, START);
  const box = useRef<HTMLDivElement>(null);
  const seen = useSeen(box);

  useEffect(() => {
    if (!seen || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => document.hidden || act('step'), 1100);
    return () => clearInterval(timer);
  }, [seen]);
  useEffect(() => {
    if (!rig.down) return;
    const timer = setTimeout(() => act('recover'), 1900);
    return () => clearTimeout(timer);
  }, [rig.down]);

  return (
    <>
      <div className="head split-head">
        <div>
          <h2>Go on, break it</h2>
          <p className="lead">
            Every step is saved before the next one starts. Pull the plug halfway through a job and
            see where it picks up.
          </p>
        </div>
        <div className="actions">
          <button
            type="button"
            className="btn pri lg"
            disabled={rig.down !== null}
            onClick={() => act('host')}
          >
            Kill the machine
          </button>
          <button
            type="button"
            className="btn sec lg"
            disabled={rig.down !== null}
            onClick={() => act('model')}
          >
            Take the model down
          </button>
        </div>
      </div>
      <div ref={box} className="rig">
        <div className="rack">
          {UNITS.map(({ part, index, name, icon: Icon }) => {
            const active = rig[part] === index;
            const down = rig.down === part;
            const state = active ? (down ? 'dead' : 'on') : down ? 'wake' : 'idle';
            return (
              <div key={name} className={`unit ${state}`}>
                <i className="led" />
                <span className="name">
                  <Icon size={16} />
                  <b>{name}</b>
                </span>
                <i className="vent" />
                <span>{WORDS[part][state]}</span>
              </div>
            );
          })}
        </div>
        <div className="console">
          <div className="progress">
            <div>
              <b>Team invites</b>
              <span className="muted">
                {rig.step} of {WORK.length} steps saved
              </span>
            </div>
            <div className="ticks" aria-hidden>
              {WORK.map((_, i) => (
                <i
                  key={i}
                  className={i < rig.step ? 'done' : i === rig.step && !rig.down ? 'next' : ''}
                />
              ))}
            </div>
          </div>
          <div className="log">
            {rig.log.map(({ id, text, tone }) => {
              const Icon = ICONS[tone];
              return (
                <div key={id} className={tone === 'ok' ? '' : tone}>
                  <Icon size={16} className={tone} />
                  <span className="cut">{text}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <p className="note">A simulation. The numbers below come from real drills.</p>
    </>
  );
}
