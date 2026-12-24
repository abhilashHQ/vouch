import { type RefObject, useEffect, useState } from 'react';

/** Whether an element is on screen. With `once` it stays true after the first time. */
export function useSeen(ref: RefObject<HTMLElement | null>, { once = false } = {}) {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        setSeen(entry.isIntersecting);
        if (once && entry.isIntersecting) observer.disconnect();
      },
      { threshold: 0.3 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, once]);
  return seen;
}
