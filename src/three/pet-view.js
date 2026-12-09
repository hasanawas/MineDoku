// The canary on its own little stage: perched on a wooden branch under a warm
// key light, turning slowly to show itself off. Tap it and it hops and chirps.
// Also makes still portraits of every look for the pet screen's gallery.
import * as THREE from 'three';
import { RoomEnvironment } from '../vendor/three/RoomEnvironment.js';
import { makeCanary } from './canary.js';
import { makeRenderer } from './quality.js';

function stage(renderer) {
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.92;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  scene.environmentIntensity = 0.55;
  const key = new THREE.DirectionalLight(0xfff0d8, 2.4);
  key.position.set(-2, 4, 4);
  const rim = new THREE.DirectionalLight(0xffb070, 2.4);
  rim.position.set(3, 2.5, -3);
  const fill = new THREE.DirectionalLight(0x9cc8ff, 0.6);
  fill.position.set(3, 0, 3);
  scene.add(key, rim, fill, new THREE.AmbientLight(0xffffff, 0.25));
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
  camera.position.set(0, 1.15, 4.1);
  camera.lookAt(0, 0.66, 0);
  return { scene, camera, env, pmrem };
}

function branch() {
  const g = new THREE.Group();
  const bark = new THREE.MeshStandardMaterial({ color: 0x7a4a26, roughness: 0.85 });
  const geo = new THREE.CylinderGeometry(0.075, 0.09, 2.6, 16, 8);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    pos.setX(i, pos.getX(i) * (1 + Math.sin(y * 9) * 0.08));
    pos.setZ(i, pos.getZ(i) * (1 + Math.cos(y * 7) * 0.08));
  }
  geo.computeVertexNormals();
  const stick = new THREE.Mesh(geo, bark);
  stick.rotation.z = Math.PI / 2;
  stick.position.y = -0.07;
  g.add(stick);
  const leafM = new THREE.MeshStandardMaterial({ color: 0x4caf50, roughness: 0.6, side: THREE.DoubleSide });
  [[-1.0, 0.6], [0.95, -0.5], [-0.6, 2.4]].forEach(([x, a]) => {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 8), leafM);
    leaf.scale.set(1, 0.18, 0.5);
    leaf.position.set(x, 0.0, 0.05);
    leaf.rotation.set(0.3, a, 0.4);
    g.add(leaf);
  });
  return g;
}

export function createPetView(canvas, look, { reduceMotion = false } = {}) {
  const { renderer } = makeRenderer(canvas, { alpha: true });
  const { scene, camera, env, pmrem } = stage(renderer);
  scene.add(branch());
  let bird = makeCanary(look);
  scene.add(bird.root);

  const resize = () => {
    const w = canvas.clientWidth || 300;
    const h = canvas.clientHeight || 300;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  addEventListener('resize', resize);
  const tap = () => bird.hop();
  canvas.addEventListener('pointerdown', tap);

  let raf = 0;
  let live = true;
  const t0 = performance.now();
  const frame = () => {
    if (!live) return;
    const t = (performance.now() - t0) / 1000;
    if (!reduceMotion) {
      bird.update(t);
      bird.root.rotation.y = Math.sin(t * 0.35) * 0.6;
    }
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  };
  const go = () => frame();
  (renderer.compileAsync ? renderer.compileAsync(scene, camera) : Promise.resolve()).then(go, go);

  return {
    hop: () => bird.hop(),
    chirp: () => bird.chirp(),
    setLook(next) {
      scene.remove(bird.root);
      bird = makeCanary(next);
      scene.add(bird.root);
      bird.update((performance.now() - t0) / 1000);
      bird.hop();
    },
    dispose() {
      live = false;
      cancelAnimationFrame(raf);
      removeEventListener('resize', resize);
      canvas.removeEventListener('pointerdown', tap);
      env.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}

// Still pictures of each look (for the gallery), made once per visit.
const portraits = new Map();
export async function portraitsOf(looks, size = 160) {
  const todo = looks.filter((l) => !portraits.has(l));
  if (todo.length) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size * 2;
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    renderer.setSize(size * 2, size * 2, false);
    const { scene, camera, env, pmrem } = stage(renderer);
    camera.position.set(0.9, 1.3, 4.2);
    camera.lookAt(0, 0.66, 0);
    for (const look of todo) {
      const bird = makeCanary(look);
      bird.update(0.3);
      bird.root.rotation.y = 0.35;
      scene.add(bird.root);
      renderer.render(scene, camera);
      portraits.set(look, canvas.toDataURL('image/png'));
      scene.remove(bird.root);
    }
    env.dispose();
    pmrem.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
  return looks.map((l) => portraits.get(l));
}
