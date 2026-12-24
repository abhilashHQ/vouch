'use client';

import { useEffect, useRef, useState } from 'react';
import { DEMO } from '@/lib/demo';
import { useScene } from '@/lib/use-scene';
import { Mark } from './mark';
import { SteelPlate } from './steel-plate';

const mount = (el: HTMLElement) =>
  import('@/lib/scenes/weight').then(({ mountWeight }) => mountWeight(el));

type State = 'waiting' | 'verifying' | 'passed' | 'opened' | 'expired' | 'stopped';
const STATUS: Record<State, string> = {
  waiting: 'NEEDS YOU',
  verifying: 'TESTING',
  passed: 'READY',
  opened: 'PR OPEN',
  expired: 'DENIED',
  stopped: 'STOPPED',
};
const TESTS = 162;

function Readout({ state }: { state: State }) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (state !== 'verifying') return;
    const start = performance.now();
    const timer = setInterval(
      () => setCount(Math.min(TESTS - 1, Math.floor((performance.now() - start) / 15))),
      60,
    );
    return () => clearInterval(timer);
  }, [state]);
  const tests = { verifying: count, passed: TESTS, opened: TESTS }[state as string];
  const cells = [
    ['Job', 'Team invites'],
    ['Diff', '+54 −1'],
    ['Tests', tests === undefined ? '---' : `${String(tests).padStart(3, '0')}/${TESTS}`],
    ['Status', STATUS[state]],
  ];
  return (
    <div className="lcd" aria-hidden>
      {cells.map(([label, value]) => (
        <div key={label}>
          <span>{label}</span>
          <b className="mono">{value}</b>
        </div>
      ))}
    </div>
  );
}

/** The demo app on a steel plate. It reports its state, and the readout above it follows. */
export function Stage() {
  const holder = useRef<HTMLSpanElement>(null);
  const demo = useRef<HTMLIFrameElement>(null);
  const [state, setState] = useState<State>('waiting');
  const ready = useScene(holder, null, mount);

  useEffect(() => {
    const follow = (e: MessageEvent<{ tarebox?: string }>) => {
      if (e.source !== demo.current?.contentWindow) return;
      const next = e.data?.tarebox;
      if (next && next in STATUS) setState(next as State);
    };
    addEventListener('message', follow);
    return () => removeEventListener('message', follow);
  }, []);

  const hop = () => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    holder.current?.animate(
      { translate: ['0', '0 -32px', '0', '0 -6px', '0'], offset: [0, 0.35, 0.7, 0.84, 1] },
      { duration: 600, easing: 'ease' },
    );
  };

  return (
    <div className="stage">
      <SteelPlate />
      <button
        type="button"
        className={`weight ${ready ? 'in' : ''}`}
        aria-label="Tarebox's steel weight"
        onClick={hop}
      >
        {!ready && <Mark size={24} />}
        <span ref={holder} className="scene" />
      </button>
      <div className="lip">
        <Readout state={state} />
        <div className="ruler" aria-hidden />
      </div>
      <div className="shot">
        <iframe ref={demo} srcDoc={DEMO} title="A demo of the Tarebox app" />
      </div>
    </div>
  );
}
