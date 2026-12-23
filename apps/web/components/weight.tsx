'use client';

import { useEffect, useRef, useState } from 'react';
import { useTheme } from '@/lib/theme';
import { Mark } from './mark';

/**
 * The mascot. The flat mark is what the server sends and what stays when WebGL is missing; three.js
 * loads after the page is up and swaps the turned steel one in.
 */
export function Weight({ className = '' }: { className?: string }) {
  const holder = useRef<HTMLDivElement>(null);
  const theme = useTheme();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = holder.current;
    if (!el) return;
    let stop: (() => void) | undefined;
    let gone = false;
    const load = () =>
      import('@/lib/weight-scene')
        .then(({ mountWeight }) => {
          if (gone) return;
          stop = mountWeight(el, theme === 'dark');
          setReady(true);
        })
        .catch(() => setReady(false));
    const idle = 'requestIdleCallback' in window;
    const id = idle
      ? requestIdleCallback(() => void load(), { timeout: 400 })
      : setTimeout(load, 50);
    return () => {
      gone = true;
      if (idle) cancelIdleCallback(id as number);
      else clearTimeout(id);
      stop?.();
    };
  }, [theme]);

  return (
    <div aria-hidden className={`relative shrink-0 ${className}`}>
      <span className="absolute inset-x-[18%] bottom-2 h-3.5 rounded-full bg-black/30 blur-[7px]" />
      {!ready && (
        <span className="absolute inset-0 grid place-items-end justify-center">
          <Mark
            size={24}
            className="h-[86%] w-auto translate-y-[5%] text-[#4a4c50] dark:text-[#9a9c9f]"
          />
        </span>
      )}
      <div ref={holder} className="absolute inset-0 [&_canvas]:block" />
    </div>
  );
}
