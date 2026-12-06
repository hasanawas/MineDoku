// Renders each treasure and power-up once as a 3D studio shot and returns the
// pictures as data URLs, so the board can show them as plain <img> tags.
import * as THREE from 'three';
import { RoomEnvironment } from '../vendor/three/RoomEnvironment.js';
import { BUILDERS } from './models.js';

const SIZE = 192;

export function renderArt(ids = Object.keys(BUILDERS)) {
  const r = createArtRenderer();
  const out = {};
  for (const id of ids) {
    const url = r.render(id);
    if (url) out[id] = url;
  }
  r.dispose();
  return out;
}

// Renders one picture at a time, so a caller can let the page breathe between them.
export function createArtRenderer() {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(SIZE, SIZE, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
  scene.environment = env;
  const key = new THREE.DirectionalLight(0xfff2dd, 2.4);
  key.position.set(-2, 4, 3);
  const rim = new THREE.DirectionalLight(0xbcd4ff, 1.6);
  rim.position.set(3, 1, -3);
  scene.add(key, rim, new THREE.AmbientLight(0xffffff, 0.25));

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 1.2, 6);
  camera.lookAt(0, 0, 0);

  const render = (id) => {
    const build = BUILDERS[id];
    if (!build) return null;
    const obj = build();
    const box = new THREE.Box3().setFromObject(obj);
    const centre = box.getCenter(new THREE.Vector3());
    const radius = box.getSize(new THREE.Vector3()).length() / 2;
    obj.position.sub(centre);
    const holder = new THREE.Group();
    holder.add(obj);
    holder.scale.setScalar(1.55 / radius);
    scene.add(holder);
    renderer.render(scene, camera);
    let url = canvas.toDataURL('image/webp', 0.92);
    if (!url.startsWith('data:image/webp')) url = canvas.toDataURL('image/png');
    scene.remove(holder);
    holder.traverse((o) => {
      o.geometry?.dispose();
      [].concat(o.material || []).forEach((m) => {
        m.map?.dispose();
        m.dispose();
      });
    });
    return url;
  };
  const dispose = () => {
    env.dispose();
    pmrem.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  };
  return { render, dispose };
}
