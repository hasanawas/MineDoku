// The reward scene shown when a mine is cleared: a chest opens, the level's
// treasures stand in front of it, and the gold and gems earned rain into it.
// Amounts are shown as treasure, not numbers.
import * as THREE from 'three';
import { RoomEnvironment } from '../vendor/three/RoomEnvironment.js';
import { rockTexture, gravelTexture, timberTexture } from './textures.js';
import { BUILDERS } from './models.js';
import * as T from './treasure.js';
import { gemCubes, applyGemEnv } from './gems.js';
import { makeRenderer, governor } from './quality.js';

export function createHaul(canvas, { gold = 0, gems = 0, finds = [], reduceMotion = false, bottomInset = () => 0 } = {}) {
  const { renderer, q: gfx } = makeRenderer(canvas, { alpha: true, shadows: true });
  renderer.toneMappingExposure = 1.1;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  scene.environmentIntensity = 0.75;

  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
  camera.position.set(0, 3.4, 7.2);
  camera.lookAt(0, 0.9, 0);

  const key = new THREE.SpotLight(0xffe2b5, 60, 20, 0.6, 0.5, 1.4);
  key.position.set(-2.5, 6, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(gfx.shadowSize, gfx.shadowSize);
  scene.add(key, new THREE.HemisphereLight(0xfff1dc, 0x1a120c, 0.5));
  const glow = new THREE.PointLight(0xffb347, 0, 5, 1.5);
  glow.position.set(0, 1.6, 0.2);
  scene.add(glow);

  // A whole mine chamber round the chest, so rock fills the screen at any
  // size: gravel floor, craggy walls all the way round, a low rock ceiling,
  // timber frames and lanterns, all fading into warm dark.
  const gravel = gravelTexture([10, 10]);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ map: gravel, bumpMap: gravel, bumpScale: 2, color: 0x5e4e42, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const crag = (geo, amp) => {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const a = Math.atan2(z, x);
      const n = 1 - amp * (Math.sin(a * 7 + y * 1.3) * 0.5 + Math.sin(a * 17 - y * 2.9) * 0.3 + Math.sin(a * 41 + y * 5.1) * 0.2);
      p.setXYZ(i, x * n, y, z * n);
    }
    geo.computeVertexNormals();
    return geo;
  };
  const rockMap = rockTexture({ repeat: [12, 2] });
  const rock = new THREE.MeshStandardMaterial({ map: rockMap, bumpMap: rockMap, bumpScale: 3, color: 0x9a8270, roughness: 0.95, side: THREE.BackSide });
  const wall = new THREE.Mesh(crag(new THREE.CylinderGeometry(11, 12, 9, 128, 24, true), 0.07), rock);
  wall.position.set(0, 4.5, 2);
  wall.receiveShadow = true;
  scene.add(wall);
  const roofMap = rockTexture({ repeat: [6, 6] });
  const roof = new THREE.Mesh(new THREE.CircleGeometry(12.5, 64), new THREE.MeshStandardMaterial({ map: roofMap, bumpMap: roofMap, bumpScale: 3, color: 0x6e5a4c, roughness: 1, side: THREE.DoubleSide }));
  roof.rotation.x = Math.PI / 2;
  roof.position.set(0, 6.2, 2);
  scene.add(roof);
  // Timber frames: one behind the chest and more round the chamber walls.
  const wood = new THREE.MeshStandardMaterial({ map: timberTexture([1, 2]), color: 0xb09080, roughness: 0.85 });
  const timberFrame = (x, z, rotY, width) => {
    const f = new THREE.Group();
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 4.4, 0.32), wood);
      post.position.set((side * width) / 2, 2.2, 0);
      post.castShadow = true;
      f.add(post);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(width + 0.6, 0.34, 0.34), wood);
    beam.position.y = 4.4;
    f.add(beam);
    f.position.set(x, 0, z);
    f.rotation.y = rotY;
    scene.add(f);
  };
  timberFrame(0, -2.6, 0, 6.2);
  for (const k of [-1, 1]) {
    timberFrame(k * 6.4, -1.2, -k * 0.75, 4.6);
    timberFrame(k * 9.2, 2.6, -k * 1.35, 4.6);
  }
  // Lanterns: warm pools of light along the walls.
  const lampGlass = new THREE.MeshBasicMaterial({ color: 0xffd58a });
  // Only the near lamps cast real light; the far ones are a lit glass and a
  // soft halo, which costs almost nothing to draw.
  const lamp = (x, y, z, power) => {
    if (power) {
      const l = new THREE.PointLight(0xffa850, power, 7, 1.6);
      l.position.set(x, y, z);
      scene.add(l);
    }
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.24, 16), lampGlass);
    glass.position.set(x, y, z);
    const halo = T.glow(0xffa850, 1.6, 0.45);
    halo.position.set(x, y, z);
    scene.add(glass, halo);
  };
  lamp(-2.67, 2.6, -2.1, 6);
  lamp(2.67, 2.6, -2.1, 6);
  for (const k of [-1, 1]) {
    lamp(k * 5.6, 2.8, -0.6, 0);
    lamp(k * 8.4, 2.8, 2.6, 0);
  }
  scene.fog = new THREE.FogExp2(0x140d08, 0.042);

  const chestObj = T.royalChest({ wood: timberTexture([1, 1]) });
  chestObj.scale.setScalar(1.1);
  chestObj.position.set(0, 0, -0.4);
  scene.add(chestObj);
  const lid = chestObj.userData.lid;

  // The level's treasures in an arc in front of the chest.
  const shown = [];
  const cubes = gemCubes(renderer);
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
    applyGemEnv(holder, cubes);
    scene.add(holder);
    shown.push(holder);
  });

  // A heap of coins already in the chest, a spill over the front, gold bars,
  // a goblet and coins scattered on the floor.
  const goldMat = T.gold();
  const top = 1.08;
  const coinBed = T.coinHeap({ count: 420, rx: 1.1, rz: 0.66, height: 0.42, y: top, seed: 4, material: goldMat });
  coinBed.position.z = -0.4;
  scene.add(coinBed);
  const spill = T.coinHeap({ count: 70, rx: 0.5, rz: 0.32, height: 0.1, y: 0, seed: 8, material: goldMat });
  spill.position.set(0.4, 0, 0.6);
  scene.add(spill);
  scene.add(T.coinScatter({ count: 22, inner: 1.35, outer: 2.3, seed: 6, material: goldMat }));
  for (const [x, y, z, ry] of [[-1.55, 0.03, 0.45, 0.4], [-1.2, 0.03, 0.85, -0.2], [-1.38, 0.2, 0.62, 0.15]]) {
    const b = T.bar(goldMat);
    b.scale.setScalar(0.5);
    b.position.set(x, y, z);
    b.rotation.y = ry;
    scene.add(b);
  }
  const cup = T.goblet(goldMat);
  cup.position.set(1.5, 0, 0.55);
  scene.add(cup);
  const GEM_KINDS = Object.keys(T.GEMS);
  const glintAt = [];
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2;
    const d = 0.25 + (k % 3) * 0.22;
    const g = T.gem(GEM_KINDS[k % GEM_KINDS.length], 0.2 + (k % 3) * 0.04);
    g.position.set(Math.cos(a) * d * 1.25, top + 0.55 - d * 0.42, Math.sin(a) * d * 0.6 - 0.4);
    g.rotation.set(-0.4, k, 0.2);
    scene.add(g);
    glintAt.push(g.position.clone().add(new THREE.Vector3(0, 0.08, 0.06)));
  }
  const sparkle = T.glints(glintAt, { size: 0.4 });
  scene.add(sparkle);

  // A shaft of warm light rising out of the open chest.
  const fade = document.createElement('canvas');
  fade.width = 4;
  fade.height = 128;
  const fx = fade.getContext('2d');
  const fg = fx.createLinearGradient(0, 0, 0, 128);
  fg.addColorStop(0, 'rgba(255,255,255,0)');
  fg.addColorStop(0.7, 'rgba(255,255,255,0.6)');
  fg.addColorStop(1, 'rgba(255,255,255,1)');
  fx.fillStyle = fg;
  fx.fillRect(0, 0, 4, 128);
  const shaftMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(fade), color: 0xffc96b, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 0.9, 3.2, 32, 1, true), shaftMat);
  shaft.position.set(0, 2.7, -0.4);
  scene.add(shaft);

  // What was earned rains in: coins for gold, cut gems for diamonds.
  const pieces = [];
  const nCoins = Math.min(46, Math.max(gold > 0 ? 8 : 0, Math.round(gold / 1.5)));
  const nGems = Math.min(14, gems * 3);
  const total = nCoins + nGems;
  for (let k = 0; k < total; k++) {
    const isGem = k % Math.max(1, Math.round(total / Math.max(1, nGems))) === 0 && pieces.filter((p) => p.gem).length < nGems;
    const obj = isGem ? T.gem(GEM_KINDS[k % GEM_KINDS.length], 0.2) : T.coin(goldMat);
    obj.traverse((o) => o.isMesh && (o.castShadow = true));
    const r = Math.sqrt(Math.random());
    const ang = Math.random() * Math.PI * 2;
    const tx = Math.cos(ang) * r * 0.85;
    const tz = Math.sin(ang) * r * 0.5 - 0.4;
    const heap = Math.min(0.7, 0.12 + total * 0.01) * (1 - r * r * 0.7);
    const ty = top + 0.4 + heap * (k / Math.max(1, total)) * 0.5 + (isGem ? 0.12 : 0.03);
    obj.visible = false;
    scene.add(obj);
    pieces.push({ obj, gem: isGem, target: new THREE.Vector3(tx, ty, tz), vy: 0, start: 1.0 + (k / Math.max(1, total)) * 1.6, landed: false, spin: 3 + Math.random() * 8, rest: new THREE.Euler((Math.random() - 0.5) * 0.8, Math.random() * 6, (Math.random() - 0.5) * 0.8) });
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
    const full = canvas.clientHeight || 1;
    renderer.setSize(w, full, false);
    // When the scene runs behind the panel too, frame the chest in the part
    // above the panel and let the mine carry on underneath it.
    const h = Math.max(1, full - (bottomInset() || 0));
    camera.aspect = w / h;
    camera.fov = w / h < 0.9 ? 40 : 34;
    camera.position.set(0, w / h < 0.9 ? 4.6 : 3.6, w / h < 0.9 ? 10.5 : 7.9);
    if (h < full) camera.setViewOffset(w, h, 0, 0, w, full);
    else camera.clearViewOffset();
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

  let started = false;
  const gov = governor(renderer, gfx, resize);
  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    gov.tick(now);
    step();
  }
  function step() {
    // before play() it draws the very first moment (t = 0), to warm up the GPU
    const dt = started ? Math.min(clock.getDelta(), 0.05) : 0;
    const t = reduceMotion ? 10 : started ? clock.elapsedTime : 0;

    lid.rotation.x = -ease((t - 0.3) / 0.7) * 1.25;
    glow.intensity = ease((t - 0.5) / 0.8) * 18 * (0.92 + Math.sin(t * 6) * 0.04);
    sparks.material.opacity = ease((t - 0.8) / 0.6) * 0.9;
    shaftMat.opacity = ease((t - 0.6) / 0.9) * (0.16 + Math.sin(t * 2.2) * 0.03);
    shaft.rotation.y = t * 0.2;
    sparkle.userData.update(t);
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
      const pull = 1 - Math.exp(-dt * 5);
      p.obj.position.x += (p.target.x - p.obj.position.x) * pull;
      p.obj.position.z += (p.target.z - p.obj.position.z) * pull;
      p.obj.rotation.x += p.spin * dt;
      p.obj.rotation.z += p.spin * dt * 0.6;
      if (p.obj.position.y <= p.target.y) {
        p.obj.position.y = p.target.y;
        if (!p.gem) p.obj.rotation.copy(p.rest);
        p.landed = true;
        onLand?.(p.gem);
      }
    }

    // The camera drifts a little so the scene feels alive.
    camera.position.x = Math.sin(t * 0.25) * 0.35;
    camera.lookAt(0, 0.95, -0.2);
    renderer.render(scene, camera);
  }
  // Compile shaders first (in the background where supported) so the chest
  // doesn't hitch on its first frames.
  // It can be built while hidden: the first frame is drawn (so everything is
  // uploaded to the graphics chip and ready), then the scene waits for play().
  let markReady;
  const ready = new Promise((r) => (markReady = r));
  let wantPlay = false;
  let warmed = false;
  const begin = () => {
    if (!running || !warmed || !wantPlay || raf) return;
    clock.start();
    started = true;
    raf = requestAnimationFrame(frame);
  };
  const warm = () => {
    if (!running) return;
    step();
    warmed = true;
    markReady();
    begin();
  };
  // The coins and gems that rain in are hidden until they fall, and compile()
  // skips hidden things: show them for that one call so their shaders are
  // ready too, instead of compiling (and hitching) as the first ones drop.
  pieces.forEach((p) => (p.obj.visible = true));
  let compiled;
  try {
    compiled = renderer.compileAsync ? renderer.compileAsync(scene, camera) : Promise.resolve(renderer.compile(scene, camera));
  } catch {
    compiled = Promise.resolve();
  }
  pieces.forEach((p) => (p.obj.visible = false));
  compiled.then(warm, warm);

  return {
    ready,
    resize,
    play() {
      wantPlay = true;
      begin();
    },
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
      cubes.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
