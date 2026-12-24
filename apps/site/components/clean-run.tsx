'use client';

import { ShieldCheck } from 'lucide-react';
import { useRef } from 'react';
import { useSeen } from '@/lib/use-seen';

const TESTS = Array.from({ length: 162 }, (_, i) => i);

export function CleanRun() {
  const box = useRef<HTMLDivElement>(null);
  const seen = useSeen(box, { once: true });
  return (
    <div ref={box} className={`box clean ${seen ? 'go' : ''}`}>
      <header>
        <ShieldCheck size={16} />
        Clean sandbox
      </header>
      <div className="count">
        <b>162</b>
        <span>tests passed</span>
      </div>
      <div className="dots" aria-hidden>
        {TESTS.map((i) => (
          <i key={i} style={{ transitionDelay: `${i * 12}ms` }} />
        ))}
      </div>
      <p className="cap">
        <b>Your tests decide</b>
        While they fail, nothing can be committed or published.
      </p>
    </div>
  );
}
