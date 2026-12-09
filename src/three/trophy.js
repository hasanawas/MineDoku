// The first-find trophy moment: a Mythical turns slowly on a dark stage with a
// warm key light, a rim light and a glow behind it.
import * as THREE from 'three';
import { RoomEnvironment } from '../vendor/three/RoomEnvironment.js';
import { BUILDERS } from './models.js';
import { gemCubes, applyGemEnv } from './gems.js';
import { makeRenderer } from './quality.js';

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
  camera.lookAt(0, 0, 0);

  const obj = BUILDERS[id]();
  const box = new THREE.Box3().setFromObject(obj);
  obj.position.sub(box.getCenter(new THREE.Vector3()));
  const holder = new THREE.Group();
  holder.add(obj);
  const fit = 2.2 / box.getSize(new THREE.Vector3()).length();
  holder.scale.setScalar(fit);
  scene.add(holder);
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
  (renderer.compileAsync ? renderer.compileAsync(scene, camera) : Promise.resolve()).then(go, go);
  return () => {
    live = false;
    cancelAnimationFrame(raf);
    removeEventListener('resize', resize);
    cubes.dispose();
    env.dispose();
    pmrem.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  };
}
