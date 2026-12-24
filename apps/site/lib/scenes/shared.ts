import {
  ACESFilmicToneMapping,
  BackSide,
  CanvasTexture,
  Color,
  DoubleSide,
  type Material,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  Path,
  PlaneGeometry,
  PMREMGenerator,
  RepeatWrapping,
  Scene,
  SphereGeometry,
  Texture,
  WebGLRenderer,
} from 'three';

/** The mark's silhouette, turned on a lathe. Units match its 24px box. */
export function profile() {
  const p = new Path();
  const q = Math.PI / 2;
  p.moveTo(0, 0);
  p.lineTo(8.2, 0);
  p.absarc(8.2, 0.8, 0.8, -q, 0, false);
  p.lineTo(9, 10.4);
  p.absarc(6.4, 10.4, 2.6, 0, q, false);
  p.lineTo(2.9, 13);
  p.absarc(2.9, 13.9, 0.9, -q, -Math.PI, true);
  p.lineTo(2, 14.6);
  p.absarc(3.6, 16.2, 1.6, -q, q, false);
  p.lineTo(0, 17.8);
  return p.getPoints(24);
}

function texture(width: number, height: number, draw: (x: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  draw(c.getContext('2d')!);
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

export const brushed = () =>
  texture(4, 1024, (x) => {
    let v = 150;
    for (let y = 0; y < 1024; y++) {
      v += (150 - v) * 0.3 + (Math.random() - 0.5) * 70;
      x.fillStyle = `rgb(${v},${v},${v})`;
      x.fillRect(0, y, 4, 1);
    }
  });

export const nap = () =>
  texture(256, 256, (x) => {
    const img = x.createImageData(256, 256);
    for (let i = 0; i < img.data.length; i += 4) {
      img.data.fill(90 + Math.random() * 130, i, i + 3);
      img.data[i + 3] = 255;
    }
    x.putImageData(img, 0, 0);
  });

/** A dark studio with strip lights, so polished metal gets bright edges and dark cores. */
function studio() {
  const s = new Scene();
  const light = (
    [w, h]: [number, number],
    [x, y, z]: [number, number, number],
    power: number,
    color = 0xffffff,
  ) => {
    const m = new Mesh(
      new PlaneGeometry(w, h),
      new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power), side: DoubleSide }),
    );
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  s.add(
    new Mesh(
      new SphereGeometry(50, 32, 16),
      new MeshBasicMaterial({ color: 0x6e675c, side: BackSide }),
    ),
  );
  light([5, 30], [-14, 4, 14], 9);
  light([2, 30], [15, 4, 12], 7);
  light([10, 26], [24, 4, -4], 2.5, 0x9fb0ff);
  light([44, 24], [0, 24, -10], 2.6);
  light([40, 6], [0, -14, 20], 0.8, 0xffc98a);
  return s;
}

function free(root: Object3D) {
  root.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    o.geometry.dispose();
    for (const m of [o.material].flat() as Material[]) {
      for (const v of Object.values(m)) if (v instanceof Texture) v.dispose();
      m.dispose();
    }
  });
}

export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** What every scene needs: a renderer in `el`, lit surroundings, one frame loop and a full cleanup. */
export function stage(
  el: HTMLElement,
  { alpha = true, surroundings = studio() }: { alpha?: boolean; surroundings?: Scene } = {},
) {
  const renderer = new WebGLRenderer({ antialias: true, alpha });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = ACESFilmicToneMapping;
  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const environment = pmrem.fromScene(surroundings, 0.02);
  scene.environment = environment.texture;
  free(surroundings);
  pmrem.dispose();
  el.append(renderer.domElement);

  let frame = 0;
  let step = () => false;
  const run = () => {
    frame = step() ? requestAnimationFrame(run) : 0;
  };
  const cleanups: (() => void)[] = [];

  return {
    renderer,
    scene,
    /** `tick` draws a frame and says whether it needs another. */
    animate(tick: () => boolean) {
      step = tick;
    },
    wake() {
      if (!frame) frame = requestAnimationFrame(run);
    },
    resize(fit: (width: number, height: number) => void) {
      const observer = new ResizeObserver(() => {
        const { clientWidth: w, clientHeight: h } = el;
        if (!w || !h) return;
        renderer.setSize(w, h);
        fit(w, h);
        // Setting the size clears the canvas, so it's drawn again before the next paint.
        step();
      });
      observer.observe(el);
      cleanups.push(() => observer.disconnect());
    },
    listen<K extends keyof HTMLElementEventMap>(
      target: HTMLElement | Window,
      type: K,
      fn: (e: HTMLElementEventMap[K]) => void,
    ) {
      target.addEventListener(type, fn as EventListener);
      cleanups.push(() => target.removeEventListener(type, fn as EventListener));
    },
    stop() {
      cancelAnimationFrame(frame);
      for (const c of cleanups) c();
      free(scene);
      environment.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}

export type SceneHandle<T> = { set: (value: T) => void; stop: () => void };
