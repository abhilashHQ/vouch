import {
  Color,
  DoubleSide,
  ExtrudeGeometry,
  LatheGeometry,
  Mesh,
  MeshPhysicalMaterial,
  Path,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Shape,
  SpotLight,
  Vector2,
} from 'three';
import { brushed, nap, profile, type SceneHandle, stage, still } from './shared';

const SIZES = [0.98, 0.87, 0.76, 0.65, 0.54];
const RESTING = -4.5;

/** Brass calibration weights bedded in velvet, one over each tab. The chosen one is lifted out. */
export function mountWeights(
  el: HTMLElement,
  first: number,
  pick: (index: number) => void,
): SceneHandle<number> {
  const { renderer, scene, animate, wake, resize, listen, stop } = stage(el, { alpha: false });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  scene.background = new Color(0x0c1466);

  const distance = 290;
  const tilt = 0.55;
  const aspect = 1232 / 392;
  const fov = 7.4;
  const camera = new PerspectiveCamera(fov, aspect, 100, 500);
  camera.position.set(0, 5 + distance * Math.sin(tilt), distance * Math.cos(tilt));
  camera.lookAt(0, 5, 0);
  const gap = (2 * distance * Math.tan((fov * Math.PI) / 360) * aspect) / SIZES.length;

  const key = new SpotLight(0xfff0dc, 5.5, 0, 0.62, 1, 0);
  key.position.set(-52, 78, 34);
  key.target.position.set(-6, 0, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 20;
  key.shadow.camera.far = 220;
  key.shadow.normalBias = 0.12;
  key.shadow.radius = 5;
  scene.add(key, key.target);

  const fuzz = nap();
  fuzz.repeat.set(0.06, 0.06);
  const velvet = new MeshPhysicalMaterial({
    color: 0x0a1578,
    roughness: 1,
    sheen: 0.25,
    sheenColor: 0x3f5cff,
    sheenRoughness: 0.5,
    bumpMap: fuzz,
    bumpScale: 1.2,
    envMapIntensity: 0.12,
    side: DoubleSide,
  });
  const bed = new Shape(
    [
      [-120, -60],
      [120, -60],
      [120, 60],
      [-120, 60],
    ].map(([x, y]) => new Vector2(x, y)),
  );
  SIZES.forEach((s, i) => {
    const well = new Path();
    well.absarc((i - 2) * gap, 0, 9 * s + 1.5, 0, Math.PI * 2, true);
    bed.holes.push(well);
  });
  const lining = new ExtrudeGeometry(bed, {
    depth: 7,
    bevelSize: 0.8,
    bevelThickness: 0.8,
    bevelSegments: 6,
    curveSegments: 64,
  });
  lining.rotateX(-Math.PI / 2);
  lining.translate(0, -7.8, 0);
  const cloth = new Mesh(lining, velvet);
  cloth.receiveShadow = cloth.castShadow = true;
  const floor = new Mesh(new PlaneGeometry(240, 120), velvet);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = RESTING;
  floor.receiveShadow = true;
  scene.add(cloth, floor);

  const brass = new MeshPhysicalMaterial({
    color: 0xe0b364,
    metalness: 1,
    roughness: 0.24,
    bumpMap: brushed(),
    bumpScale: 0.5,
  });
  const turned = new LatheGeometry(profile(), 128);
  const set = SIZES.map((s, i) => {
    const m = new Mesh(turned, brass);
    m.scale.setScalar(s);
    m.position.set((i - 2) * gap, RESTING, 0);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    return m;
  });

  const calm = still();
  let on = first;
  let over = -1;
  animate(() => {
    let moving = false;
    set.forEach((m, i) => {
      const goal = i === on ? 3.5 : i === over ? -2.5 : RESTING;
      const left = goal - m.position.y;
      if (calm || Math.abs(left) < 0.01) m.position.y = goal;
      else {
        m.position.y += left * 0.12;
        moving = true;
      }
    });
    renderer.render(scene, camera);
    return moving;
  });
  resize(() => {});
  const under = (e: MouseEvent) => {
    const box = el.getBoundingClientRect();
    return Math.max(0, Math.min(4, Math.floor(((e.clientX - box.left) / box.width) * 5)));
  };
  const hover = (i: number) => {
    if (i === over) return;
    over = i;
    wake();
  };
  listen(el, 'pointermove', (e) => hover(under(e)));
  listen(el, 'pointerleave', () => hover(-1));
  listen(el, 'click', (e) => pick(under(e)));
  wake();
  return {
    set: (i) => {
      on = i;
      wake();
    },
    stop,
  };
}
