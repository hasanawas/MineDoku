// The reward scene shown when a mine is cleared: a chest opens, the level's
// treasures stand in front of it, and the gold and gems earned rain into it.
// Amounts are shown as treasure, not numbers.
import * as THREE from 'three';
import { RoomEnvironment } from '../vendor/three/RoomEnvironment.js';
import { chest as buildChest, nugget, diamond, mat, BUILDERS } from './models.js';

export function createHaul(canvas, { gold = 0, gems = 0, finds = [], reduceMotion = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  scene.environmentIntensity = 0.5;

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
  camera.position.set(0, 3.4, 7.2);
  camera.lookAt(0, 0.9, 0);

  const key = new THREE.SpotLight(0xffe2b5, 60, 20, 0.6, 0.5, 1.4);
  key.position.set(-2.5, 6, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  scene.add(key, new THREE.HemisphereLight(0xfff1dc, 0x1a120c, 0.5));
  const glow = new THREE.PointLight(0xffb347, 0, 5, 1.5);
  glow.position.set(0, 1.6, 0.2);
  scene.add(glow);

  // A stone floor that fades into the dark.
  const floor = new THREE.Mesh(new THREE.CircleGeometry(6, 48), new THREE.MeshStandardMaterial({ color: 0x2a221c, roughness: 0.95 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const chestObj = buildChest();
  chestObj.position.set(0, 0, -0.4);
  scene.add(chestObj);
  const lid = chestObj.userData.lid;

  // The level's treasures in an arc in front of the chest.
  const shown = [];
  finds.forEach((id, k) => {
    const build = BUILDERS[id];
    if (!build) return;
    const obj = build();
    const box = new THREE.Box3().setFromObject(obj);
    const size = box.getSize(new THREE.Vector3()).length();
    obj.scale.multiplyScalar(0.95 / size);
    const holder = new THREE.Group();
    holder.add(obj);
    const n = finds.length;
    const a = (k - (n - 1) / 2) * Math.min(0.42, 2.4 / n);
    holder.position.set(Math.sin(a) * 2.9, 0.45, Math.cos(a) * 2.9 - 1.5);
    holder.userData = { baseY: 0.45, phase: k * 0.7, delay: 0.3 + k * 0.12 };
    holder.scale.setScalar(0.001);
    holder.traverse((o) => o.isMesh && (o.castShadow = true));
    scene.add(holder);
    shown.push(holder);
  });

  // Gold and gems: one piece per few coins, capped so it stays readable.
  const goldMat = mat.gold();
  const pieces = [];
  const nNuggets = Math.min(40, Math.round(gold / 2));
  const nGems = Math.min(12, gems * 3);
  const total = nNuggets + nGems;
  for (let k = 0; k < total; k++) {
    const isGem = k % Math.max(1, Math.round(total / Math.max(1, nGems))) === 0 && pieces.filter((p) => p.gem).length < nGems;
    const obj = isGem ? diamond() : nugget(k + 5, 0.32, goldMat);
    if (isGem) obj.scale.setScalar(0.34);
    obj.traverse((o) => o.isMesh && (o.castShadow = true));
    // Where it lands: a heap inside the chest, higher in the middle.
    const r = Math.sqrt(Math.random());
    const ang = Math.random() * Math.PI * 2;
    const tx = Math.cos(ang) * r * 0.85;
    const tz = Math.sin(ang) * r * 0.5 - 0.4;
    const heap = Math.min(0.85, 0.15 + total * 0.012) * (1 - r * r * 0.7);
    const ty = 1.12 + heap * (k / total) + 0.08;
    obj.position.set(tx * 0.4, 6 + Math.random() * 2, tz + 0.4);
    obj.visible = false;
    scene.add(obj);
    pieces.push({ obj, gem: isGem, target: new THREE.Vector3(tx, ty, tz), vy: 0, start: 1.0 + (k / Math.max(1, total)) * 1.6, landed: false, spin: Math.random() * 6 });
  }

  // Sparkles over the chest.
  const sparkCount = 80;
  const sparkGeo = new THREE.BufferGeometry();
  const sp = new Float32Array(sparkCount * 3);
  for (let k = 0; k < sparkCount; k++) {
    sp[k * 3] = (Math.random() - 0.5) * 2.4;
    sp[k * 3 + 1] = 1.2 + Math.random() * 2;
    sp[k * 3 + 2] = (Math.random() - 0.5) * 1.4 - 0.4;
  }
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: 0xffe0a0, size: 0.06, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(sparks);

  function resize() {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w / h < 0.9 ? 40 : 34;
    camera.position.set(0, w / h < 0.9 ? 4.6 : 3.4, w / h < 0.9 ? 10.5 : 7.2);
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  const clock = new THREE.Clock();
  let running = true;
  let raf = 0;
  let onLand = null;
  const ease = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

  function frame() {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = reduceMotion ? 10 : clock.elapsedTime;

    lid.rotation.x = -ease((t - 0.3) / 0.7) * 1.95;
    glow.intensity = ease((t - 0.5) / 0.8) * 18 * (0.92 + Math.sin(t * 6) * 0.04);
    sparks.material.opacity = ease((t - 0.8) / 0.6) * 0.8;
    const arr = sparkGeo.attributes.position.array;
    for (let k = 0; k < sparkCount; k++) {
      arr[k * 3 + 1] += dt * 0.3;
      if (arr[k * 3 + 1] > 3.4) arr[k * 3 + 1] = 1.2;
    }
    sparkGeo.attributes.position.needsUpdate = true;

    shown.forEach((h) => {
      const k = ease((t - h.userData.delay) / 0.5);
      h.scale.setScalar(Math.max(0.001, k));
      h.position.y = h.userData.baseY + Math.sin(t * 1.6 + h.userData.phase) * 0.06;
      h.rotation.y = t * 0.6 + h.userData.phase;
    });

    for (const p of pieces) {
      if (t < p.start) continue;
      if (!p.obj.visible) {
        p.obj.visible = true;
        p.obj.position.set(p.target.x * 0.3, 5.5, p.target.z + 0.3);
      }
      if (p.landed) continue;
      p.vy -= 18 * dt;
      p.obj.position.y += p.vy * dt;
      p.obj.position.x += (p.target.x - p.obj.position.x) * Math.min(1, dt * 5);
      p.obj.position.z += (p.target.z - p.obj.position.z) * Math.min(1, dt * 5);
      p.obj.rotation.x += p.spin * dt;
      p.obj.rotation.z += p.spin * dt * 0.6;
      if (p.obj.position.y <= p.target.y) {
        p.obj.position.y = p.target.y;
        p.landed = true;
        onLand?.(p.gem);
      }
    }

    // The camera drifts a little so the scene feels alive.
    camera.position.x = Math.sin(t * 0.25) * 0.35;
    camera.lookAt(0, 0.95, -0.2);
    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(frame);

  return {
    onLand(fn) {
      onLand = fn;
    },
    dispose() {
      running = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      scene.traverse((o) => {
        o.geometry?.dispose?.();
        [].concat(o.material || []).forEach((m) => {
          m.map?.dispose?.();
          m.dispose?.();
        });
      });
      env.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
