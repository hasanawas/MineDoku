// Renders each treasure and power-up once as a 3D studio shot and returns the
// pictures as data URLs, so the board can show them as plain <img> tags.
import * as THREE from 'three';
import { RoomEnvironment } from '../vendor/three/RoomEnvironment.js';
import { BUILDERS } from './models.js';
import { gemCubes, applyGemEnv, softboxRoom } from './gems.js';

const SIZE = 192;
const SS = 2; // rendered at twice the size, then scaled down for crisp facets

// What the stones refract: a scatter of bright and dark patches, so each
// facet shows its own flash of light or shadow, like a real cut stone.
function studioTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#b8b0a6';
  x.fillRect(0, 0, 256, 256);
  let seed = 7;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 160; i++) {
    const v = r();
    const l = v < 0.3 ? 20 + r() * 40 : v < 0.6 ? 140 + r() * 70 : 235 + r() * 20;
    x.fillStyle = `rgb(${l},${l},${Math.min(255, l * 0.97)})`;
    const w = 6 + r() * 26;
    const h = 6 + r() * 26;
    x.save();
    x.translate(r() * 256, r() * 256);
    x.rotate(r() * Math.PI);
    x.fillRect(-w / 2, -h / 2, w, h);
    x.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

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
  renderer.setSize(SIZE * SS, SIZE * SS, false);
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

  // A studio backdrop for see-through stones to refract: bright softboxes
  // above, a warm grey sweep and a dark floor. It is only seen through the
  // stones; the picture's transparency comes from a separate mask render.
  const studio = studioTexture();
  const gemEnv = pmrem.fromScene(softboxRoom(), 0.02).texture;
  const cubes = gemCubes(renderer);
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const big = document.createElement('canvas');
  big.width = big.height = SIZE * SS;
  const out = document.createElement('canvas');
  out.width = out.height = SIZE;
  const ctx = out.getContext('2d', { willReadFrequently: true });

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
    holder.scale.setScalar((1.55 / radius) * (obj.userData.artScale || 1));
    scene.add(holder);
    applyGemEnv(holder, cubes);
    let glassy = false;
    holder.traverse((o) => [].concat(o.material || []).forEach((m) => (glassy ||= m.transmission > 0)));
    scene.background = glassy ? studio : null;
    scene.environment = glassy ? gemEnv : env;
    renderer.render(scene, camera);
    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.drawImage(canvas, 0, 0, SIZE, SIZE);
    if (glassy) {
      // Keep the colour, take the shape from a plain white silhouette.
      const colour = ctx.getImageData(0, 0, SIZE, SIZE);
      scene.background = null;
      scene.overrideMaterial = white;
      renderer.render(scene, camera);
      scene.overrideMaterial = null;
      ctx.clearRect(0, 0, SIZE, SIZE);
      ctx.drawImage(canvas, 0, 0, SIZE, SIZE);
      const mask = ctx.getImageData(0, 0, SIZE, SIZE);
      for (let i = 3; i < colour.data.length; i += 4) colour.data[i] = mask.data[i];
      ctx.putImageData(colour, 0, 0);
      scene.background = null;
    }
    scene.environment = env;
    let url = out.toDataURL('image/webp', 0.92);
    if (!url.startsWith('data:image/webp')) url = out.toDataURL('image/png');
    scene.remove(holder);
    holder.traverse((o) => {
      o.geometry?.dispose();
      [].concat(o.material || []).forEach((m) => {
        if (!m.userData.gem) m.map?.dispose();
        m.bumpMap?.dispose();
        m.dispose();
      });
    });
    return url;
  };
  const dispose = () => {
    env.dispose();
    studio.dispose();
    gemEnv.dispose();
    cubes.dispose();
    white.dispose();
    pmrem.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  };
  return { render, dispose };
}
