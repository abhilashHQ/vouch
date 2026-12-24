'use client';

import { useEffect, useRef } from 'react';

/** Turned steel under studio light, drawn once per size at half resolution. */
function paint(c: HTMLCanvasElement) {
  const w = (c.width = Math.max(1, Math.round(c.offsetWidth / 2)));
  const h = (c.height = Math.max(1, Math.round(c.offsetHeight / 2)));
  const x = c.getContext('2d');
  if (!x) return;
  const img = x.createImageData(w, h);
  const cx = w * 0.74;
  const cy = -20;
  const rings = new Float32Array(Math.ceil(Math.hypot(w, h - cy)) + 2);
  let v = 0;
  for (let i = 0; i < rings.length; i++) {
    v = v * 0.72 + (Math.random() - 0.5);
    rings[i] = v;
  }
  const lobe = (a: number, at: number, width: number) => {
    let t = Math.abs(a - at) % Math.PI;
    if (t > Math.PI / 2) t = Math.PI - t;
    return Math.exp(-((t / width) ** 2));
  };
  for (let y = 0; y < h; y++) {
    for (let i = 0; i < w; i++) {
      const r = Math.hypot(i - cx, y - cy);
      const a = Math.atan2(y - cy, i - cx);
      const light = lobe(a, 2.35, 0.3) + 0.6 * lobe(a, 1.25, 0.16) + 0.35 * lobe(a, 0.4, 0.3);
      const k = Math.floor(r);
      const ring = rings[k]! * (1 - r + k) + rings[k + 1]! * (r - k);
      const g = 176 + 66 * light + ring * 9 * (0.6 + light) + (Math.random() - 0.5) * 3;
      img.data.set([g, g + 0.5, g + 2, 255], (y * w + i) * 4);
    }
  }
  x.putImageData(img, 0, 0);
}

export function SteelPlate() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(() => paint(c), 60);
    });
    observer.observe(c);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, []);
  return <canvas ref={canvas} className="steel" aria-hidden />;
}
