// The first-find trophy moment: a Mythical turns slowly on a dark stage with a
// warm key light, a rim light and a glow behind it.
import * as THREE from 'three';
import { RoomEnvironment } from '../vendor/three/RoomEnvironment.js';
import { BUILDERS } from './models.js';
import { gemCubes, applyGemEnv } from './gems.js';
import { makeRenderer, compileGently } from './quality.js';
import { timberTexture } from './textures.js';

export function createTrophy(canvas, id) {
  const { renderer } = makeRenderer(canvas, { alpha: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
  scene.environment = env;
  const key = new THREE.DirectionalLight(0xfff0d8, 2.6);
  key.position.set(-2, 4, 3);
  const rim = new THREE.DirectionalLight(0xff9a4a, 2.2);
  rim.position.set(3, 2, -3);
  scene.add(key, rim, new THREE.AmbientLight(0xffffff, 0.3));
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0.9, 7.5);
  camera.lookAt(0, -0.25, 0);

  const obj = BUILDERS[id]();
  const box = new THREE.Box3().setFromObject(obj);
  obj.position.sub(box.getCenter(new THREE.Vector3()));
  const holder = new THREE.Group();
  holder.add(obj);
  const fit = 2.2 / box.getSize(new THREE.Vector3()).length();
  holder.scale.setScalar(fit);
  scene.add(holder);
  // The trophy shelf, shown only in this moment: a wood-grain plank with a back
  // board and lip, iron braces and a velvet cushion the Mythical turns above.
  const shelf = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ map: timberTexture([2, 0.4]), color: 0x7e5c44, roughness: 0.85 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x2c2a28, metalness: 0.8, roughness: 0.5 });
  const velvet = new THREE.MeshStandardMaterial({ color: 0x3e0a12, roughness: 1 });
  const plank = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.14, 1.0), wood);
  const lip = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.09, 0.07), wood);
  lip.position.set(0, 0.09, 0.5);
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.7, 0.07), wood);
  back.position.set(0, 0.85, -0.5);
  shelf.add(plank, lip, back);
  for (const x of [-1.05, 1.05]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.2, 0.16), wood);
    leg.position.set(x, -1.1, 0);
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.7, 0.06), iron);
    brace.position.set(x, -0.3, 0.26);
    brace.rotation.x = -0.75;
    shelf.add(leg, brace);
  }
  const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.54, 0.09, 32), velvet);
  cushion.position.y = 0.11;
  shelf.add(cushion);
  // Cushion top sits just under the trophy (it bobs 0.06 up and down).
  shelf.position.y = -(box.getSize(new THREE.Vector3()).y * fit) / 2 - 0.155 + 0.12;
  scene.add(shelf);
  const cubes = gemCubes(renderer);
  applyGemEnv(holder, cubes);

  const resize = () => {
    const w = canvas.clientWidth || innerWidth;
    const h = canvas.clientHeight || innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();
  addEventListener('resize', resize);
  let raf = 0;
  let start = 0;
  const frame = () => {
    if (!start) start = performance.now();
    const t = (performance.now() - start) / 1000;
    // Rises in with a little overshoot, then turns.
    const k = Math.min(1, t / 0.7);
    const pop = 1 + Math.sin(k * Math.PI) * 0.12;
    holder.scale.setScalar(fit * k * pop + 0.0001);
    holder.rotation.y = t * 1.1 - 0.6;
    holder.position.y = Math.sin(t * 1.6) * 0.06;
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  };
  // Shaders compile in the background first, so the trophy doesn't stutter in.
  let live = true;
  const go = () => live && frame();
  compileGently(renderer, scene, camera).then(go, go);
  return () => {
    live = false;
    cancelAnimationFrame(raf);
    removeEventListener('resize', resize);
    cubes.dispose();
    env.dispose();
    pmrem.dispose();
    shelf.traverse((o) => o.isMesh && o.geometry.dispose());
    [wood, iron, velvet].forEach((m) => (m.map?.dispose(), m.dispose()));
    renderer.dispose();
    renderer.forceContextLoss();
  };
}
