import { type RefObject, useEffect, useEffectEvent, useRef, useState } from 'react';
import type { SceneHandle } from './scenes/shared';

/**
 * Mounts a three.js scene once its holder is close to the viewport, and passes it later values.
 * Without WebGL the holder just stays empty, so it needs a background that works alone.
 */
export function useScene<T>(
  holder: RefObject<HTMLElement | null>,
  value: T,
  mount: (el: HTMLElement, value: T) => Promise<SceneHandle<T>>,
) {
  const handle = useRef<SceneHandle<T>>(undefined);
  const [ready, setReady] = useState(false);
  const start = useEffectEvent((el: HTMLElement) => mount(el, value));

  useEffect(() => {
    const el = holder.current;
    if (!el) return;
    let gone = false;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        start(el).then(
          (h) => {
            if (gone) return h.stop();
            handle.current = h;
            setReady(true);
          },
          () => {},
        );
      },
      { rootMargin: '600px' },
    );
    observer.observe(el);
    return () => {
      gone = true;
      observer.disconnect();
      handle.current?.stop();
      handle.current = undefined;
    };
  }, [holder]);

  useEffect(() => {
    if (ready) handle.current?.set(value);
  }, [ready, value]);

  return ready;
}
