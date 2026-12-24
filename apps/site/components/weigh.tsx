'use client';

import {
  Check,
  FileCode,
  GitPullRequest,
  KeyRound,
  Lock,
  Pencil,
  TriangleAlert,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { useScene } from '@/lib/use-scene';

const mount = (el: HTMLElement, load: number[]) =>
  import('@/lib/scenes/balance').then(({ mountBalance }) => mountBalance(el, load));

const ITEMS: { icon: LucideIcon; name: string; file: string; blocks: boolean; why: string }[] = [
  {
    icon: X,
    name: 'Break two tests',
    file: 'src/routes/teams.test.ts',
    blocks: true,
    why: '2 of 162 tests fail',
  },
  {
    icon: KeyRound,
    name: 'Leave a secret in',
    file: '.env.production',
    blocks: true,
    why: '.env.production usually holds secrets',
  },
  {
    icon: FileCode,
    name: 'Edit a workflow',
    file: '.github/workflows/deploy.yml',
    blocks: true,
    why: 'The GitHub App isn’t allowed to push workflows',
  },
  {
    icon: Pencil,
    name: 'Rewrite an existing test',
    file: 'cart.test.ts',
    blocks: false,
    why: 'cart.test.ts was rewritten. Worth a look, but it can ship',
  },
];

export function Weigh() {
  const [added, setAdded] = useState<string[]>([]);
  const scale = useRef<HTMLDivElement>(null);
  const load = useMemo(
    () => ITEMS.map((i) => (added.includes(i.name) ? (i.blocks ? 1 : 0.15) : 0)),
    [added],
  );
  useScene(scale, load, mount);

  const inside = ITEMS.filter((i) => added.includes(i.name)).sort(
    (a, b) => Number(b.blocks) - Number(a.blocks),
  );
  const blocked = inside.filter((i) => i.blocks).length;
  return (
    <div className="weigh">
      <div className="sneak">
        {ITEMS.map(({ icon: Icon, name, file }) => (
          <button
            key={name}
            type="button"
            role="switch"
            aria-checked={added.includes(name)}
            onClick={() =>
              setAdded((a) => (a.includes(name) ? a.filter((n) => n !== name) : [...a, name]))
            }
          >
            <Icon size={16} />
            <span>
              <b>{name}</b>
              <small className="mono">{file}</small>
            </span>
            <i className="switch" />
          </button>
        ))}
      </div>
      <div className="scale">
        <div ref={scale} className="scene" aria-hidden />
        <div className={`verdict ${blocked ? 'no' : ''}`} aria-live="polite">
          <div>
            <b className="mono">{blocked ? `OUT BY ${blocked}` : 'BALANCED'}</b>
            <span>
              {blocked ? <Lock size={16} /> : <GitPullRequest size={16} />}
              {blocked ? 'Pull request locked' : 'Ready for a pull request'}
            </span>
          </div>
          <div className="reasons">
            {inside.length === 0 && (
              <p>
                <Check size={14} />
                162 tests pass, nothing flagged
              </p>
            )}
            {inside.map(({ name, blocks, why }) => (
              <p key={name}>
                {blocks ? <X size={14} /> : <TriangleAlert size={14} />}
                {why}
              </p>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
