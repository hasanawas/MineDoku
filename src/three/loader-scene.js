// The loading screen: a bearded miner in a hard hat swings his pickaxe into a
// rock face lit by his headlamp and a lantern. Each strike throws sparks, rock
// chips and dust, and now and then a gold nugget glints in the wall.
import * as THREE from 'three';
import { makeMiner, pickaxe, lerpPose, minerMaterials } from './miner-rig.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (t) => {
  t = clamp(t);
  return t * t * (3 - 2 * t);
};
const easeIn = (t) => clamp(t) ** 2.4;

// The swing, as poses. Miner faces +X (the wall).
const REST = {
  spine: [0.05, 0, 0],
  chest: [0.05, 0, 0],
  neck: [0.05, 0, 0],
  lSh: [-0.9, -0.45, 0.1], lEl: [-1.1, 0, 0],
  rSh: [-0.75, 0.4, -0.1], rEl: [-1.2, 0, 0],
  lHip: [-0.25, 0, 0.05], lKn: [0.35, 0, 0], lAn: [-0.1, 0, 0],
  rHip: [0.25, 0, -0.05], rKn: [0.15, 0, 0], rAn: [-0.1, 0, 0],
  drop: -0.03,
};
const WINDUP = {
  spine: [-0.18, 0.15, 0],
  chest: [-0.12, 0.1, 0],
  neck: [0.15, 0, 0],
  head: [0.1, 0, 0],
  lSh: [-3.0, -0.3, 0.15], lEl: [-0.9, 0, 0],
  rSh: [-3.15, 0.3, -0.15], rEl: [-0.75, 0, 0],
  lHip: [-0.3, 0, 0.05], lKn: [0.25, 0, 0], lAn: [0.05, 0, 0],
  rHip: [0.3, 0, -0.05], rKn: [0.1, 0, 0], rAn: [-0.2, 0, 0],
  drop: -0.01,
};
const STRIKE = {
  spine: [0.22, -0.05, 0],
  chest: [0.1, -0.05, 0],
  neck: [-0.12, 0, 0],
  head: [-0.05, 0, 0],
  lSh: [-1.72, -0.32, 0.1], lEl: [-0.12, 0, 0],
  rSh: [-1.68, 0.32, -0.1], rEl: [-0.08, 0, 0],
  lHip: [-0.45, 0, 0.05], lKn: [0.6, 0, 0], lAn: [-0.15, 0, 0],
  rHip: [0.15, 0, -0.05], rKn: [0.35, 0, 0], rAn: [-0.2, 0, 0],
  drop: -0.09,
};

// A rock texture: mottled stone with darker cracks and a few mineral flecks.
function rockTextures() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#6b5442';
  g.fillRect(0, 0, S, S);
  let seed = 9;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 380; i++) {
    const x = r() * S;
    const y = r() * S;
    const rad = 6 + r() * 34;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    const v = r() < 0.5 ? '40,28,20' : '150,120,95';
    gr.addColorStop(0, `rgba(${v},${0.12 + r() * 0.18})`);
    gr.addColorStop(1, `rgba(${v},0)`);
    g.fillStyle = gr;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  g.strokeStyle = 'rgba(20,12,8,0.35)';
  for (let i = 0; i < 10; i++) {
    g.lineWidth = 0.6 + r() * 1.6;
    g.beginPath();
    let x = r() * S;
    let y = r() * S;
    g.moveTo(x, y);
    for (let k = 0; k < 6; k++) {
      x += (r() - 0.5) * 40;
      y += (r() - 0.3) * 30;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  for (let i = 0; i < 160; i++) {
    g.fillStyle = r() < 0.15 ? 'rgba(255,205,90,0.8)' : 'rgba(230,220,200,0.35)';
    g.fillRect(r() * S, r() * S, 1.5, 1.5);
  }
  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 1.6);
  map.colorSpace = THREE.SRGBColorSpace;
  const bump = new THREE.CanvasTexture(c);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(3, 1.6);
  return { map, bump };
}

// The rock face, built flat in local space (the face is the plane z = 0,
// looking along +Z) and then turned to sit at an angle in front of the miner.
function rockWall(M) {
  const g = new THREE.Group();
  const tx = rockTextures();
  const faceMat = new THREE.MeshStandardMaterial({ map: tx.map, bumpMap: tx.bump, bumpScale: 3, roughness: 0.92 });
  const rockMat = new THREE.MeshStandardMaterial({ map: tx.map, bumpMap: tx.bump, bumpScale: 2, roughness: 0.95, flatShading: true });
  const darkMat = new THREE.MeshStandardMaterial({ map: tx.map, color: 0x8a7a6a, bumpMap: tx.bump, bumpScale: 2, roughness: 1, flatShading: true });
  const geo = new THREE.PlaneGeometry(7, 3.6, 90, 46);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const n = Math.sin(x * 2.1 + y * 1.3) * 0.14 + Math.sin(x * 5.3 - y * 4.1) * 0.06 + Math.sin(x * 11 + y * 9) * 0.025 + Math.abs(Math.sin(x * 3.7 + y * 6.1)) * 0.05;
    p.setZ(i, n);
  }
  geo.computeVertexNormals();
  const face = new THREE.Mesh(geo, faceMat);
  face.position.set(0, 1.5, -0.05);
  face.receiveShadow = true;
  g.add(face);
  for (let k = 0; k < 12; k++) {
    const r = 0.1 + ((k * 37) % 10) / 40;
    const b = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), k % 2 ? rockMat : darkMat);
    b.position.set(-2.6 + k * 0.45 + ((k * 7) % 3) * 0.05, r * 0.55, 0.12 + ((k * 13) % 4) * 0.06);
    if (Math.abs(b.position.x) < 0.5) b.position.x += 0.9; // keep the strike spot clear
    b.rotation.set(k, k * 2, k * 3);
    b.castShadow = b.receiveShadow = true;
    g.add(b);
  }
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc23a, metalness: 1, roughness: 0.25, emissive: 0x6a3d00, emissiveIntensity: 0.6 });
  const vein = [];
  for (let k = 0; k < 8; k++) {
    const n = new THREE.Mesh(new THREE.DodecahedronGeometry(0.03 + (k % 3) * 0.014, 0), gold);
    n.position.set(-0.28 + k * 0.08, 0.98 + Math.sin(k * 1.7) * 0.1, 0.06);
    n.rotation.set(k, k * 1.3, 0);
    g.add(n);
    vein.push(n);
  }
  return { group: g, vein };
}

function timber(M) {
  const g = new THREE.Group();
  const postGeo = new THREE.BoxGeometry(0.17, 2.9, 0.17);
  for (const x of [-2.2, 2.2]) {
    const post = new THREE.Mesh(postGeo, M.wood);
    post.position.set(x, 1.45, 0.15);
    post.castShadow = post.receiveShadow = true;
    g.add(post);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.19, 0.19), M.wood);
  beam.position.set(0, 2.9, 0.15);
  beam.castShadow = true;
  g.add(beam);
  return g;
}

function lantern() {
  const g = new THREE.Group();
  const frame = new THREE.MeshStandardMaterial({ color: 0x2a2522, metalness: 0.6, roughness: 0.4 });
  const glass = new THREE.MeshBasicMaterial({ color: 0xffb54a, toneMapped: false });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.16, 12), glass);
  g.add(body);
  for (const y of [-0.09, 0.09]) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.025, 12), frame);
    c.position.y = y;
    g.add(c);
  }
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.008, 6, 16, Math.PI), frame);
  handle.position.y = 0.1;
  g.add(handle);
  const light = new THREE.PointLight(0xffa040, 2.2, 5, 1.8);
  light.castShadow = true;
  light.shadow.mapSize.set(512, 512);
  g.add(light);
  g.userData.light = light;
  g.userData.glass = glass;
  return g;
}

export function createLoaderScene(canvas, { reduceMotion = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0d0907);
  scene.fog = new THREE.Fog(0x0d0907, 4, 9);
  const M = minerMaterials();

  scene.add(new THREE.HemisphereLight(0x8a7a6a, 0x120c08, 0.55));
  const rimLight = new THREE.DirectionalLight(0x7f9fcf, 1.4);
  rimLight.position.set(-3, 3, -2);
  scene.add(rimLight);
  // a soft warm key from the camera side so the miner's face reads
  const key = new THREE.SpotLight(0xffd9a8, 9, 10, 0.5, 0.8, 1.2);
  key.position.set(3.2, 2.8, 2.2);
  key.target.position.set(0.1, 1.1, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  scene.add(key, key.target);

  // floor
  const floor = new THREE.Mesh(new THREE.CircleGeometry(6, 48), new THREE.MeshStandardMaterial({ color: 0x2b2019, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // The rock face sits in front of the miner at an angle, so the camera can
  // look at his face and still see where the pick lands.
  const IMPACT = new THREE.Vector3(1.1, 1.0, 0.05);
  const set = new THREE.Group();
  set.position.set(IMPACT.x, 0, IMPACT.z);
  set.rotation.y = -0.47;
  scene.add(set);
  const wall = rockWall(M);
  set.add(wall.group);
  set.add(timber(M));
  const lamp = lantern();
  lamp.position.set(-1.0, 2.55, 0.35);
  set.add(lamp);

  // the miner, side-on to the wall
  const miner = makeMiner();
  miner.root.rotation.y = Math.PI / 2;
  miner.root.position.set(-0.32, 0, 0.12);
  scene.add(miner.root);
  const pick = pickaxe(M);
  pick.rotation.set(Math.PI, Math.PI / 2, 0);
  pick.position.set(0, -0.08, 0.02);
  pick.traverse((o) => o.isMesh && (o.castShadow = true));
  miner.j.rWr.add(pick);

  // headlamp beam
  const head = new THREE.SpotLight(0xfff0cc, 7, 6, 0.48, 0.85, 1.5);
  head.castShadow = true;
  head.shadow.mapSize.set(512, 512);
  miner.lamp.add(head);
  head.position.set(0, 0, 0.03);
  const headTarget = new THREE.Object3D();
  headTarget.position.set(0, -0.2, 2);
  miner.lamp.add(headTarget);
  head.target = headTarget;
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: 0.03, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const beam = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.2, 24, 1, true), beamMat);
  beam.rotation.x = -Math.PI / 2;
  beam.position.z = 0.62;
  miner.lamp.add(beam);

  // sparks, chips and dust
  const SPARKS = 40;
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3));
  const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: 0xffc860, size: 0.035, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  sparks.frustumCulled = false;
  scene.add(sparks);
  const sparkVel = [];
  for (let k = 0; k < SPARKS; k++) sparkVel.push(new THREE.Vector3(-0.6 - Math.random() * 2, 0.5 + Math.random() * 2.2, (Math.random() - 0.5) * 2.2));
  const chipMat = new THREE.MeshStandardMaterial({ color: 0x6a5240, roughness: 1, flatShading: true });
  const chips = [];
  for (let k = 0; k < 10; k++) {
    const c = new THREE.Mesh(new THREE.TetrahedronGeometry(0.02 + Math.random() * 0.025), chipMat);
    c.castShadow = true;
    scene.add(c);
    chips.push({ mesh: c, v: new THREE.Vector3(-0.4 - Math.random() * 1.2, 0.6 + Math.random() * 1.6, (Math.random() - 0.5) * 1.6) });
  }
  const DUST = 160;
  const dustGeo = new THREE.BufferGeometry();
  const dp = new Float32Array(DUST * 3);
  for (let k = 0; k < DUST; k++) {
    dp[k * 3] = (Math.random() - 0.5) * 3;
    dp[k * 3 + 1] = Math.random() * 2.6;
    dp[k * 3 + 2] = (Math.random() - 0.5) * 3;
  }
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xd8c0a0, size: 0.012, transparent: true, opacity: 0.55, depthWrite: false }));
  scene.add(dust);

  const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 30);
  function resize() {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  const impactPoint = IMPACT.clone();
  const PERIOD = 1.7;
  // Phone framing: further back and more head-on, so the miner and the wall both fit.
  const NA = 0.3, ND = 7.2, NX = 0.42, NY = 1.6, NL = 0.7;
  let lastCycle = -1;
  let onStrike = null;
  let running = true;
  let raf = 0;
  const clock = new THREE.Clock();

  function poseAt(u) {
    // 0..0.45 wind up, 0.45..0.62 strike, 0.62..0.8 hold and recoil, 0.8..1 settle back
    if (u < 0.45) return lerpPose(REST, WINDUP, smooth(u / 0.45));
    if (u < 0.62) return lerpPose(WINDUP, STRIKE, easeIn((u - 0.45) / 0.17));
    if (u < 0.8) return lerpPose(STRIKE, lerpPose(STRIKE, REST, 0.15), smooth((u - 0.62) / 0.18));
    return lerpPose(lerpPose(STRIKE, REST, 0.15), REST, smooth((u - 0.8) / 0.2));
  }

  let forcedT = null;
  function frame() {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    draw(forcedT ?? (reduceMotion ? 0.7 : clock.getElapsedTime()));
  }
  function draw(t) {
    const cycle = Math.floor(t / PERIOD);
    const u = (t % PERIOD) / PERIOD;
    miner.setPose(poseAt(u));
    miner.setMouth(u > 0.55 && u < 0.7 ? 0.6 : 0.05);
    miner.setBlink(Math.sin(t * 1.3) > 0.985 ? 1 : 0);

    // impact effects
    const since = u - 0.62;
    if (cycle !== lastCycle && u >= 0.62) {
      lastCycle = cycle;
      pick.userData.tip.getWorldPosition(impactPoint);
      onStrike?.();
    }
    const live = since >= 0 && since < 0.35;
    const st = since * PERIOD;
    const sp = sparkGeo.attributes.position.array;
    for (let k = 0; k < SPARKS; k++) {
      const v = sparkVel[k];
      sp[k * 3] = impactPoint.x + v.x * st;
      sp[k * 3 + 1] = impactPoint.y + v.y * st - 4.9 * st * st;
      sp[k * 3 + 2] = impactPoint.z + v.z * st;
    }
    sparkGeo.attributes.position.needsUpdate = true;
    sparks.material.opacity = live ? 1 - since / 0.35 : 0;
    for (const c of chips) {
      const ct = Math.max(0, st);
      c.mesh.visible = since >= 0 && since < 0.5;
      c.mesh.position.set(impactPoint.x + c.v.x * ct, Math.max(0.03, impactPoint.y + c.v.y * ct - 4.9 * ct * ct), impactPoint.z + c.v.z * ct);
      c.mesh.rotation.set(ct * 9, ct * 7, 0);
    }
    // gold glints after a strike
    wall.vein.forEach((n, k) => (n.material.emissiveIntensity = 0.5 + (live ? 1.6 * (1 - since / 0.35) : 0) + Math.sin(t * 2 + k) * 0.15));
    // lantern flicker
    lamp.userData.light.intensity = 2.2 + Math.sin(t * 13) * 0.2 + Math.sin(t * 7.3) * 0.15;
    lamp.rotation.z = Math.sin(t * 1.2) * 0.05;
    // drifting dust
    const d = dustGeo.attributes.position.array;
    for (let k = 0; k < DUST; k++) {
      d[k * 3 + 1] += 0.0012 + Math.sin(t + k) * 0.0006;
      if (d[k * 3 + 1] > 2.6) d[k * 3 + 1] = 0;
    }
    dustGeo.attributes.position.needsUpdate = true;

    // slow cinematic camera drift (three-quarter front view), with a small kick on each strike
    const kick = live ? Math.exp(-since * 20) * 0.015 : 0;
    const narrow = camera.aspect < 0.8;
    const a = (narrow ? NA : 0.5) + Math.sin(t * 0.18) * 0.06;
    const dist = narrow ? ND : 4.3;
    camera.fov = narrow ? 38 : 30;
    camera.updateProjectionMatrix();
    camera.position.set((narrow ? NX : 0.4) + Math.sin(a) * dist, (narrow ? NY : 1.5) + Math.sin(t * 0.23) * 0.05 + kick, Math.cos(a) * dist);
    scene.fog.near = narrow ? 6.2 : 4;
    scene.fog.far = narrow ? 13 : 9;
    if (narrow) camera.lookAt(NX, NL, -0.1);
    else camera.lookAt(0.5, 1.0, -0.1);
    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(frame);

  return {
    // For previews and tests: freeze the animation at a time in seconds.
    at(t) {
      forcedT = t;
      draw(t);
    },
    onStrike(fn) {
      onStrike = fn;
    },
    dispose() {
      running = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      scene.traverse((o) => {
        o.geometry?.dispose?.();
      });
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
