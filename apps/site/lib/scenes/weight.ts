import {
  CapsuleGeometry,
  DirectionalLight,
  Group,
  LatheGeometry,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { brushed, profile, type SceneHandle, stage, still } from './shared';

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/** The mascot. It turns a little towards the pointer. */
export function mountWeight(el: HTMLElement): SceneHandle<null> {
  const { renderer, scene, animate, wake, resize, listen, stop } = stage(el, {
    surroundings: new RoomEnvironment(),
  });
  const camera = new PerspectiveCamera(24, 1, 1, 200);
  camera.position.set(0, 12.5, 56);
  camera.lookAt(0, 8.6, 0);
  const key = new DirectionalLight(0xffffff, 2.2);
  key.position.set(-14, 26, 22);
  scene.add(key);

  const steel = new MeshPhysicalMaterial({
    color: 0x6a6c70,
    metalness: 1,
    roughness: 0.3,
    bumpMap: brushed(),
    bumpScale: 1.1,
  });
  const slot = new MeshStandardMaterial({
    color: 0xfafafa,
    roughness: 0.5,
    emissive: 0xffffff,
    emissiveIntensity: 0.55,
  });
  const body = new Group();
  body.add(new Mesh(new LatheGeometry(profile(), 160), steel));
  for (const side of [-1, 1]) {
    const angle = side * 0.34;
    const eye = new Mesh(new CapsuleGeometry(0.85, 2.3, 12, 32), slot);
    eye.scale.z = 0.16;
    eye.position.set(Math.sin(angle) * 9, 6.4, Math.cos(angle) * 9);
    eye.rotation.y = angle;
    body.add(eye);
  }
  scene.add(body);

  let goalY = -0.28;
  let goalX = 0;
  body.rotation.y = goalY;
  animate(() => {
    body.rotation.y += (goalY - body.rotation.y) * 0.08;
    body.rotation.x += (goalX - body.rotation.x) * 0.08;
    renderer.render(scene, camera);
    return Math.abs(goalY - body.rotation.y) + Math.abs(goalX - body.rotation.x) > 0.001;
  });
  resize((w, h) => {
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  });
  if (!still()) {
    listen(window, 'pointermove', (e) => {
      const box = el.getBoundingClientRect();
      goalY = clamp((e.clientX - box.left - box.width / 2) / 1100, -0.6, 0.6);
      goalX = clamp((e.clientY - box.top - box.height / 2) / 5000, -0.05, 0.08);
      wake();
    });
  }
  return { set: () => {}, stop };
}
