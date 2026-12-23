import {
  ACESFilmicToneMapping,
  CanvasTexture,
  CapsuleGeometry,
  DirectionalLight,
  Group,
  LatheGeometry,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Path,
  PerspectiveCamera,
  PMREMGenerator,
  RepeatWrapping,
  Scene,
  WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/** The flat mark's silhouette, turned on a lathe. Units match its 24px box. */
function profile() {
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

function brushed() {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 1024;
  const x = c.getContext('2d')!;
  let v = 150;
  for (let y = 0; y < c.height; y++) {
    v += (150 - v) * 0.3 + (Math.random() - 0.5) * 70;
    x.fillStyle = `rgb(${v},${v},${v})`;
    x.fillRect(0, y, c.width, 1);
  }
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/** Draws the steel weight into `el` and returns the cleanup. Throws when there is no WebGL. */
export function mountWeight(el: HTMLElement, dark: boolean): () => void {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = dark ? 1.15 : 1;

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.03);
  scene.environment = environment.texture;
  room.dispose();
  pmrem.dispose();

  const camera = new PerspectiveCamera(24, 1, 1, 200);
  camera.position.set(0, 12.5, 56);
  camera.lookAt(0, 8.6, 0);
  const key = new DirectionalLight(0xffffff, 2.2);
  key.position.set(-14, 26, 22);
  scene.add(key);

  const grain = brushed();
  const steel = new MeshPhysicalMaterial({
    color: dark ? 0x9a9c9f : 0x6a6c70,
    metalness: 1,
    roughness: 0.3,
    bumpMap: grain,
    bumpScale: 1.1,
  });
  const slot = new MeshStandardMaterial({
    color: dark ? 0x060606 : 0xfafafa,
    roughness: 0.5,
    emissive: dark ? 0x000000 : 0xffffff,
    emissiveIntensity: 0.55,
  });
  const turned = new LatheGeometry(profile(), 160);
  const capsule = new CapsuleGeometry(0.85, 2.3, 12, 32);
  const body = new Group();
  body.add(new Mesh(turned, steel));
  for (const side of [-1, 1]) {
    const angle = side * 0.34;
    const eye = new Mesh(capsule, slot);
    eye.scale.z = 0.16;
    eye.position.set(Math.sin(angle) * 9, 6.4, Math.cos(angle) * 9);
    eye.rotation.y = angle;
    body.add(eye);
  }
  scene.add(body);

  let goalY = -0.28;
  let goalX = 0;
  let frame = 0;
  body.rotation.y = goalY;
  const draw = () => renderer.render(scene, camera);
  const tick = () => {
    body.rotation.y += (goalY - body.rotation.y) * 0.08;
    body.rotation.x += (goalX - body.rotation.x) * 0.08;
    draw();
    const left = Math.abs(goalY - body.rotation.y) + Math.abs(goalX - body.rotation.x);
    frame = left > 0.001 ? requestAnimationFrame(tick) : 0;
  };
  const follow = (e: PointerEvent) => {
    const box = el.getBoundingClientRect();
    goalY = clamp((e.clientX - box.left - box.width / 2) / 1100, -0.6, 0.6);
    goalX = clamp((e.clientY - box.top - box.height / 2) / 5000, -0.05, 0.08);
    if (!frame) frame = requestAnimationFrame(tick);
  };

  const sized = new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = el;
    if (!w || !h) return;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    draw();
  });
  el.append(renderer.domElement);
  sized.observe(el);
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    window.addEventListener('pointermove', follow);
  }

  return () => {
    window.removeEventListener('pointermove', follow);
    cancelAnimationFrame(frame);
    sized.disconnect();
    for (const it of [turned, capsule, steel, slot, grain, environment, renderer]) it.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
  };
}
