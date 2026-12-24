import {
  type BufferGeometry,
  CapsuleGeometry,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  Group,
  LatheGeometry,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  type Object3D,
  PerspectiveCamera,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three';
import { profile, type SceneHandle, stage, still } from './shared';

const ARM = 16.5;
const PIVOT = 24;
const PAN = -13;

const metal = (color: number, roughness = 0.24) =>
  new MeshPhysicalMaterial({ color, metalness: 1, roughness });
const turn = (points: [number, number][]) =>
  new LatheGeometry(
    points.map(([x, y]) => new Vector2(x, y)),
    96,
  );
function put(parent: Object3D, shape: BufferGeometry, material: Material, x = 0, y = 0, z = 0) {
  const m = new Mesh(shape, material);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

/** The mascot is the standard, the diff sits opposite, and each `load` above zero drops on its pan. */
export function mountBalance(el: HTMLElement, first: number[]): SceneHandle<number[]> {
  const { renderer, scene, animate, wake, resize, stop } = stage(el);
  const camera = new PerspectiveCamera(16, 1, 10, 300);
  const key = new DirectionalLight(0xfff0dc, 1.6);
  key.position.set(-20, 40, 30);
  scene.add(key);
  const brass = metal(0xe0b364);
  const steel = metal(0xb4b7bd, 0.3);
  const red = metal(0xc8372b, 0.35);
  const amber = metal(0xd9791f, 0.35);

  put(
    scene,
    turn([
      [0, 0],
      [8, 0],
      [8.4, 0.4],
      [8.4, 1],
      [8, 1.4],
      [3, 1.9],
      [1.6, 3],
      [1, 5],
      [0.7, 8],
      [0.7, 23],
      [1.1, 23.6],
      [1.1, 24.6],
      [0, 25.4],
    ]),
    brass,
  );
  const beam = new Group();
  beam.position.y = PIVOT;
  scene.add(beam);
  put(
    beam,
    turn([
      [0, -17],
      [0.35, -17],
      [0.42, -16],
      [0.8, 0],
      [0.42, 16],
      [0.35, 17],
      [0, 17],
    ]),
    brass,
  ).rotation.z = Math.PI / 2;
  put(beam, new ConeGeometry(0.28, 9, 16), steel, 0, -4.5, 1.1).rotation.x = Math.PI;
  put(beam, new SphereGeometry(1.2, 32, 16), brass, 0, 0, 0.4);

  const pan = () => {
    const g = new Group();
    scene.add(g);
    put(g, new TorusGeometry(0.5, 0.13, 12, 32), brass, 0, -0.4, 0);
    put(
      g,
      turn([
        [0, PAN],
        [5.4, PAN],
        [6.6, -12.3],
        [6.8, -12.3],
        [5.6, -13.35],
        [0, -13.35],
      ]),
      steel,
    );
    const top = new Vector3(0, -0.9, 0);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
      const end = new Vector3(Math.cos(a) * 6.6, -12.3, Math.sin(a) * 6.6);
      const chain = put(g, new CylinderGeometry(0.05, 0.05, top.distanceTo(end), 6), brass);
      chain.position.copy(top).lerp(end, 0.5);
      chain.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), end.clone().sub(top).normalize());
    }
    return g;
  };
  const left = pan();
  const right = pan();
  const body = new LatheGeometry(profile(), 96);
  const stand = (parent: Object3D, material: Material, scale: number, x = 0, z = 0) => {
    const m = put(parent, body, material, x, PAN, z);
    m.scale.setScalar(scale);
    return m;
  };
  const standard = stand(left, steel, 0.4);
  const slot = new MeshBasicMaterial({ color: 0x0a0d22 });
  for (const side of [-1, 1]) {
    const a = side * 0.34;
    const eye = put(
      standard,
      new CapsuleGeometry(0.85, 2.3, 12, 32),
      slot,
      Math.sin(a) * 9,
      6.4,
      Math.cos(a) * 9,
    );
    eye.scale.z = 0.16;
    eye.rotation.y = a;
  }
  stand(right, brass, 0.4);
  const extras = [
    stand(right, red, 0.17, -4.6, 1.8),
    stand(right, red, 0.17, 4.6, 1.8),
    stand(right, red, 0.17, 0, 5),
    stand(right, amber, 0.13, 3.2, 4.4),
  ];

  const calm = still();
  let load = first;
  let angle = 0;
  let speed = 0;
  const height = extras.map(() => 1);
  animate(() => {
    const goal = -Math.min(0.3, load.reduce((a, b) => a + b, 0) * 0.13);
    if (calm) angle = goal;
    else {
      speed = (speed + (goal - angle) * 0.03) * 0.92;
      angle += speed;
    }
    beam.rotation.z = angle;
    left.position.set(-Math.cos(angle) * ARM, PIVOT - Math.sin(angle) * ARM, 0);
    right.position.set(Math.cos(angle) * ARM, PIVOT + Math.sin(angle) * ARM, 0);
    extras.forEach((m, i) => {
      height[i] = load[i] ? (calm ? 0 : height[i]! * 0.78) : 1;
      m.visible = load[i]! > 0;
      m.position.y = PAN + height[i]! * 9;
    });
    renderer.render(scene, camera);
    return !calm && (Math.abs(speed) > 0.00005 || Math.abs(goal - angle) > 0.0005);
  });
  resize((w, h) => {
    camera.aspect = w / h;
    camera.position.set(0, 26, Math.max(118, 176 / camera.aspect));
    camera.lookAt(0, 13.5, 0);
    camera.updateProjectionMatrix();
  });
  wake();
  return {
    set: (next) => {
      load = next;
      wake();
    },
    stop,
  };
}
