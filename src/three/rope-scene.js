// The loading screen: a cute little miner slides down a rope into the mine
// while the game loads. How far down he is shows how much has loaded. When
// everything is ready he lets go, lands with a bounce and cheers.
//
// The cartoon body (big head, glossy eyes, mitten hands, capsule limbs posed
// by pointing them at targets) follows the procedural character approach of
// the animation-skills "zach-d-films" engine, made chunkier and cuter.
import * as THREE from 'three';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (t) => {
  t = clamp(t);
  return t * t * (3 - 2 * t);
};
const UP = new THREE.Vector3(0, 1, 0);
const DOWN = new THREE.Vector3(0, -1, 0);

// ---------- textures ----------
function rng(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}
function rockTexture() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#5e4836';
  g.fillRect(0, 0, S, S);
  const r = rng(9);
  for (let i = 0; i < 320; i++) {
    const x = r() * S;
    const y = r() * S;
    const rad = 6 + r() * 34;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    const v = r() < 0.5 ? '35,24,16' : '140,110,85';
    gr.addColorStop(0, `rgba(${v},${0.12 + r() * 0.18})`);
    gr.addColorStop(1, `rgba(${v},0)`);
    g.fillStyle = gr;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  for (let i = 0; i < 140; i++) {
    g.fillStyle = r() < 0.18 ? 'rgba(255,205,90,0.85)' : 'rgba(230,220,200,0.3)';
    g.fillRect(r() * S, r() * S, 1.6, 1.6);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function woodTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#7a4a26';
  g.fillRect(0, 0, 64, 256);
  const r = rng(5);
  for (let i = 0; i < 40; i++) {
    g.strokeStyle = `rgba(${r() < 0.5 ? '40,22,10' : '170,110,60'},${0.15 + r() * 0.25})`;
    g.lineWidth = 1 + r() * 2;
    g.beginPath();
    const x = r() * 64;
    g.moveTo(x, 0);
    g.bezierCurveTo(x + (r() - 0.5) * 10, 80, x + (r() - 0.5) * 10, 170, x + (r() - 0.5) * 8, 256);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function ropeTexture() {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#c9a46a';
  g.fillRect(0, 0, 32, 64);
  g.strokeStyle = 'rgba(90,60,25,0.55)';
  g.lineWidth = 4;
  for (let y = -32; y < 96; y += 12) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(32, y + 16);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- the cute miner ----------
function sph(r, mat, pos = [0, 0, 0], scl = [1, 1, 1], seg = 24) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75)), mat);
  m.position.set(...pos);
  m.scale.set(...scl);
  return m;
}

// A limb that runs from its group's origin to a target point: a capsule we
// stretch and turn, so arms and legs can be posed by where the hand or foot goes.
function limb(radius, mat) {
  const g = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, 1, 6, 14), mat);
  g.add(mesh);
  const end = new THREE.Group();
  g.add(end);
  const tmp = new THREE.Vector3();
  const q = new THREE.Quaternion();
  return {
    g,
    end,
    // target is in the parent's space
    reach(target) {
      tmp.copy(target).sub(g.position);
      const len = Math.max(0.05, tmp.length());
      q.setFromUnitVectors(DOWN, tmp.normalize());
      g.quaternion.copy(q);
      mesh.scale.set(1, Math.max(0.01, len - radius * 1.2), 1);
      mesh.position.y = -len / 2;
      end.position.y = -len;
    },
  };
}

function makeCuteMiner() {
  const M = {
    skin: new THREE.MeshStandardMaterial({ color: 0xf3b88f, roughness: 0.55 }),
    cheek: new THREE.MeshStandardMaterial({ color: 0xff7f86, roughness: 0.6, transparent: true, opacity: 0.55 }),
    eye: new THREE.MeshStandardMaterial({ color: 0x1a120e, roughness: 0.15, metalness: 0.1 }),
    shine: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    mouth: new THREE.MeshStandardMaterial({ color: 0x5a1a14, roughness: 0.6 }),
    tash: new THREE.MeshStandardMaterial({ color: 0x5a3418, roughness: 0.8 }),
    hat: new THREE.MeshStandardMaterial({ color: 0xffc21a, roughness: 0.32, metalness: 0.05 }),
    lampBody: new THREE.MeshStandardMaterial({ color: 0x3a3a3a, roughness: 0.4, metalness: 0.6 }),
    lens: new THREE.MeshBasicMaterial({ color: 0xfff6d0 }),
    shirt: new THREE.MeshStandardMaterial({ color: 0xd8443a, roughness: 0.75 }),
    overalls: new THREE.MeshStandardMaterial({ color: 0x3f72c4, roughness: 0.7 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xe2b04a, roughness: 0.3, metalness: 0.9 }),
    glove: new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.7 }),
    boot: new THREE.MeshStandardMaterial({ color: 0x4a2c18, roughness: 0.6 }),
    sole: new THREE.MeshStandardMaterial({ color: 0x1e140e, roughness: 0.8 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xcfd6dd, roughness: 0.3, metalness: 0.9 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x8a5428, roughness: 0.7 }),
  };
  const root = new THREE.Group(); // at the hips
  const body = new THREE.Group();
  root.add(body);

  // round tummy in overalls, red shirt on top
  body.add(sph(0.21, M.overalls, [0, 0.12, 0], [1, 1.05, 0.9], 32));
  body.add(sph(0.2, M.shirt, [0, 0.27, -0.01], [1.02, 0.8, 0.9], 32));
  const bib = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.15, 0.04), M.overalls);
  bib.position.set(0, 0.26, 0.15);
  bib.rotation.x = -0.25;
  body.add(bib);
  for (const s of [-1, 1]) body.add(sph(0.022, M.brass, [s * 0.07, 0.31, 0.17]));
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.022, 8, 32), new THREE.MeshStandardMaterial({ color: 0x3a2414, roughness: 0.7 }));
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1, 0.9, 1);
  belt.position.y = 0.05;
  body.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.02), M.brass);
  buckle.position.set(0, 0.05, 0.19);
  body.add(buckle);

  // a small pickaxe strapped across the back
  const pick = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.55, 10), M.wood);
  pick.add(handle);
  const headG = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.022, 8, 20, Math.PI * 0.7), M.steel);
  headG.rotation.z = Math.PI * 0.15;
  headG.position.y = 0.17;
  pick.add(headG);
  pick.position.set(0, 0.22, -0.2);
  pick.rotation.z = 0.7;
  body.add(pick);

  // the big head
  const neck = new THREE.Group();
  neck.position.y = 0.4;
  body.add(neck);
  const head = new THREE.Group();
  head.position.y = 0.2;
  neck.add(head);
  head.add(sph(0.25, M.skin, [0, 0, 0], [1, 0.95, 0.95], 40));
  for (const s of [-1, 1]) {
    head.add(sph(0.05, M.skin, [s * 0.245, -0.01, 0], [0.5, 0.9, 0.8]));
    // glossy eyes with two sparkles
    head.add(sph(0.05, M.eye, [s * 0.088, 0.02, 0.21], [0.85, 1.15, 0.55]));
    head.add(sph(0.017, M.shine, [s * 0.088 + 0.016, 0.05, 0.236]));
    head.add(sph(0.008, M.shine, [s * 0.088 - 0.014, 0.0, 0.238]));
    head.add(sph(0.042, M.cheek, [s * 0.155, -0.065, 0.185], [1, 0.6, 0.3]));
    // a twirly moustache
    const t = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.014, 8, 16, Math.PI * 1.2), M.tash);
    t.position.set(s * 0.04, -0.075, 0.225);
    t.rotation.set(0, 0, s > 0 ? Math.PI * 1.05 : -Math.PI * 0.25);
    head.add(t);
  }
  head.add(sph(0.038, M.skin, [0, -0.04, 0.245], [1.1, 0.9, 0.9]));
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.011, 8, 20, Math.PI), M.mouth);
  smile.rotation.z = Math.PI;
  smile.position.set(0, -0.12, 0.2);
  head.add(smile);
  const open = sph(0.04, M.mouth, [0, -0.13, 0.205], [1, 0.8, 0.5]);
  open.visible = false;
  head.add(open);

  // hard hat with a headlamp
  const hat = new THREE.Group();
  hat.position.set(0, 0.07, -0.01);
  hat.rotation.x = -0.12;
  head.add(hat);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.27, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), M.hat);
  dome.scale.set(1, 0.85, 1.02);
  hat.add(dome);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.32, 0.025, 48), M.hat);
  brim.scale.z = 1.08;
  brim.position.z = 0.03;
  hat.add(brim);
  const ridge = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.022, 8, 40, Math.PI), M.hat);
  ridge.rotation.y = Math.PI / 2;
  ridge.scale.set(1, 0.85, 1);
  hat.add(ridge);
  const lamp = new THREE.Group();
  lamp.position.set(0, 0.12, 0.24);
  lamp.rotation.x = -0.3;
  hat.add(lamp);
  const lb = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.06, 24), M.lampBody);
  lb.rotation.x = Math.PI / 2;
  lamp.add(lb);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.045, 24), M.lens);
  lens.position.z = 0.031;
  lamp.add(lens);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.009, 8, 24), M.brass);
  ring.position.z = 0.03;
  lamp.add(ring);

  // arms (shoulder to mitten) and stubby legs (hip to boot)
  const arms = {};
  const legs = {};
  for (const s of [-1, 1]) {
    const a = limb(0.055, M.shirt);
    a.g.position.set(s * 0.2, 0.32, 0);
    body.add(a.g);
    a.end.add(sph(0.068, M.glove, [0, 0, 0], [1, 1.05, 0.9]));
    const thumb = sph(0.03, M.glove, [-s * 0.05, 0.02, 0.03]);
    a.end.add(thumb);
    arms[s] = a;
    const l = limb(0.07, M.overalls);
    l.g.position.set(s * 0.1, 0.02, 0);
    root.add(l.g);
    const boot = new THREE.Group();
    boot.add(sph(0.085, M.boot, [0, -0.02, 0.04], [1, 0.8, 1.4]));
    const sole = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.03, 20), M.sole);
    sole.scale.z = 1.45;
    sole.position.set(0, -0.075, 0.04);
    boot.add(sole);
    l.end.add(boot);
    legs[s] = { ...l, boot };
  }

  return { root, body, head, neck, arms, legs, lamp, smile, open };
}

// ---------- the mine shaft ----------
function buildShaft(scene) {
  const rockTex = rockTexture();
  const wallTex = rockTex.clone();
  wallTex.repeat.set(2, 4);
  wallTex.needsUpdate = true;
  const rock = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.95 });
  // back wall, bumpy
  const geo = new THREE.PlaneGeometry(6, 14, 60, 140);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    p.setZ(i, Math.sin(x * 2.3 + y * 1.1) * 0.12 + Math.sin(x * 5.1 - y * 3.7) * 0.05 + Math.abs(Math.sin(x * 3.3 + y * 5.9)) * 0.06);
  }
  geo.computeVertexNormals();
  const back = new THREE.Mesh(geo, rock);
  back.position.set(0, 5, -1.3);
  scene.add(back);
  for (const s of [-1, 1]) {
    const side = new THREE.Mesh(geo, rock);
    side.position.set(s * 2.1, 5, 0);
    side.rotation.y = -s * Math.PI / 2;
    scene.add(side);
  }

  // timber frames up the shaft
  const woodTex = woodTexture();
  const wood = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.8 });
  const post = new THREE.BoxGeometry(0.22, 14, 0.22);
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(post, wood);
    m.position.set(s * 1.55, 5, -1.05);
    scene.add(m);
  }
  const beam = new THREE.BoxGeometry(3.4, 0.2, 0.22);
  for (let y = 1.9; y < 12; y += 1.9) {
    const m = new THREE.Mesh(beam, wood);
    m.position.set(0, y, -1.05);
    scene.add(m);
  }

  // the floor: packed dirt with a few rocks
  const floorTex = rockTex.clone();
  floorTex.repeat.set(3, 2);
  floorTex.needsUpdate = true;
  const floor = new THREE.Mesh(new THREE.CircleGeometry(3, 48), new THREE.MeshStandardMaterial({ map: floorTex, color: 0x8a7060, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const stone = new THREE.MeshStandardMaterial({ map: rockTex, roughness: 0.95, flatShading: true });
  const r = rng(21);
  for (let i = 0; i < 9; i++) {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.08 + r() * 0.16, 0), stone);
    const a = r() * Math.PI * 2;
    const d = 0.9 + r() * 0.9;
    m.position.set(Math.cos(a) * d, 0.04, -Math.abs(Math.sin(a)) * d * 0.6 - 0.2);
    m.rotation.set(r() * 3, r() * 3, r() * 3);
    scene.add(m);
  }

  // glowing crystals growing out of the walls: the colour in the scene
  const crystals = new THREE.Group();
  const cols = [0x7fe0ff, 0xb98cff, 0xff8fb0, 0x86f0b0];
  const spots = [
    [-1.35, 0.15, -0.6, 0],
    [-1.25, 0.1, -0.3, 1],
    [1.3, 0.12, -0.5, 2],
    [1.4, 2.6, -0.8, 0],
    [-1.4, 3.8, -0.7, 1],
    [1.3, 5.2, -0.6, 3],
    [-1.3, 6.6, -0.8, 2],
  ];
  for (const [x, y, z, c] of spots) {
    const mat = new THREE.MeshStandardMaterial({ color: cols[c], emissive: cols[c], emissiveIntensity: 0.45, roughness: 0.2, flatShading: true });
    const cl = new THREE.Group();
    for (let k = 0; k < 4; k++) {
      const h = 0.18 + r() * 0.25;
      const m = new THREE.Mesh(new THREE.ConeGeometry(0.05 + r() * 0.03, h, 6), mat);
      m.position.set((r() - 0.5) * 0.15, h / 2, (r() - 0.5) * 0.15);
      m.rotation.set((r() - 0.5) * 0.8, 0, (r() - 0.5) * 0.8);
      cl.add(m);
    }
    cl.position.set(x, y, z);
    if (y > 1) cl.rotation.z = x > 0 ? Math.PI / 2 : -Math.PI / 2;
    crystals.add(cl);
    if (y < 1) {
      // only the clusters on the floor light their surroundings; the rest just glow
      const light = new THREE.PointLight(cols[c], 1.6, 2.4, 2);
      light.position.set(x * 0.85, y + 0.2, z + 0.3);
      crystals.add(light);
    }
  }
  scene.add(crystals);

  // a mine cart full of gold on the floor
  const cart = new THREE.Group();
  const iron = new THREE.MeshStandardMaterial({ color: 0x5a5f66, roughness: 0.5, metalness: 0.7 });
  const tub = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.32, 0.36, 4, 1, true), new THREE.MeshStandardMaterial({ color: 0x6a4a30, roughness: 0.7, side: THREE.DoubleSide }));
  tub.rotation.y = Math.PI / 4;
  tub.position.y = 0.32;
  cart.add(tub);
  const gold = new THREE.MeshStandardMaterial({ color: 0xffc93a, roughness: 0.25, metalness: 0.9, emissive: 0x3a2200 });
  for (let i = 0; i < 14; i++) {
    const n = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07 + r() * 0.05, 0), gold);
    n.position.set((r() - 0.5) * 0.45, 0.44 + r() * 0.1, (r() - 0.5) * 0.45);
    cart.add(n);
  }
  for (const x of [-0.22, 0.22])
    for (const z of [-0.2, 0.2]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 16), iron);
      w.rotation.z = Math.PI / 2;
      w.position.set(x * 1.1, 0.09, z);
      cart.add(w);
    }
  cart.position.set(0.95, 0, -0.75);
  cart.rotation.y = -0.5;
  scene.add(cart);

  // a hanging lantern
  const lantern = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.18, 16), new THREE.MeshBasicMaterial({ color: 0xffd58a }));
  lantern.add(glass);
  const capM = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.08, 16), iron);
  capM.position.y = 0.13;
  lantern.add(capM);
  const glow = new THREE.PointLight(0xffb060, 4, 6, 1.6);
  glow.castShadow = true;
  glow.shadow.mapSize.set(256, 256);
  lantern.add(glow);
  lantern.position.set(-1.0, 1.75, -0.85);
  scene.add(lantern);

  // the rope: a long twisted cord from far above
  const ropeTex = ropeTexture();
  ropeTex.repeat.set(1, 80);
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 16, 10, 1, true), new THREE.MeshStandardMaterial({ map: ropeTex, roughness: 0.9 }));
  rope.geometry.translate(0, -8, 0); // hangs down from its top
  const ropePivot = new THREE.Group();
  ropePivot.position.set(0.3, 14, 0.12);
  ropePivot.add(rope);
  scene.add(ropePivot);

  return { ropePivot, glass, glow };
}

// ---------- the scene ----------
export function createRopeScene(canvas, { reduceMotion = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x120c08);
  scene.fog = new THREE.Fog(0x120c08, 5, 12);
  scene.add(new THREE.HemisphereLight(0xb8a088, 0x1a120c, 0.9));
  const key = new THREE.DirectionalLight(0xffe2bc, 1.6);
  key.position.set(2, 6, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x8fb4ff, 0.9);
  rim.position.set(-2, 3, -3);
  scene.add(rim);

  const shaft = buildShaft(scene);
  const miner = makeCuteMiner();
  miner.root.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });
  scene.add(miner.root);
  // the headlamp throws a beam on the floor
  const beam = new THREE.SpotLight(0xfff2d0, 6, 8, 0.45, 0.6, 1.2);
  miner.lamp.add(beam);
  beam.position.set(0, 0, 0.05);
  const beamTarget = new THREE.Object3D();
  beamTarget.position.set(0, 0, 2);
  miner.lamp.add(beamTarget);
  beam.target = beamTarget;

  // dust: a puff ring on landing, and motes floating in the air
  const motesGeo = new THREE.BufferGeometry();
  const MOTES = 70;
  const mp = new Float32Array(MOTES * 3);
  const r = rng(77);
  for (let i = 0; i < MOTES; i++) mp.set([(r() - 0.5) * 3, r() * 8, (r() - 0.5) * 1.6], i * 3);
  motesGeo.setAttribute('position', new THREE.BufferAttribute(mp, 3));
  const motes = new THREE.Points(motesGeo, new THREE.PointsMaterial({ color: 0xffd9a0, size: 0.025, transparent: true, opacity: 0.6, depthWrite: false }));
  scene.add(motes);
  const puffMat = new THREE.MeshBasicMaterial({ color: 0xc9a885, transparent: true, opacity: 0, depthWrite: false });
  const puffs = [];
  for (let k = 0; k < 10; k++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), puffMat.clone());
    m.userData.a = (k / 10) * Math.PI * 2;
    scene.add(m);
    puffs.push(m);
  }

  const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 40);
  // a soft fill from the camera so his face always reads
  const fill = new THREE.PointLight(0xffe6c8, 2.2, 9, 1.2);
  fill.position.set(0.3, 0.4, 0.2);
  camera.add(fill);
  scene.add(camera);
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

  // Heights: the miner's hips start far above and stop just above the floor.
  const TOP = 8.5;
  const HANG = 1.25; // hips while still on the rope at the bottom
  const STAND = 0.38; // hips when standing on the floor
  const DROP = 0.32; // seconds to fall from the rope to the floor
  const ROPE_X = 0.3;
  const ROPE_Z = 0.12;

  let target = 0; // loading progress, 0 to 1
  let shown = 0; // where the miner is, eased towards the target
  let camY = TOP;
  let finishAt = null; // time the miner reached the bottom after loading ended
  let finishResolve = null;
  let landed = null;
  let start = null;
  let last = 0;
  let raf = 0;
  let running = true;
  let forced = null;
  let landHook = null;

  function pose(t, hipY, phase, k) {
    // phase: 'rope', 'fall', 'land'. k: progress inside the phase.
    const m = miner;
    m.root.position.set(0, hipY, 0);
    const slideSpeed = phase === 'rope' ? 1 : 0;
    // hand-over-hand: the hands take turns reaching down the rope
    const cyc = t * 3.2;
    if (phase === 'rope') {
      // He hangs beside the rope, facing us, so his face stays in view.
      const sway = reduceMotion ? 0 : Math.sin(t * 1.3) * 0.12;
      m.root.position.x = ROPE_X - 0.26;
      m.root.rotation.set(0, sway - 0.15, -0.08 + Math.sin(t * 1.3 + 1) * 0.04);
      m.body.rotation.set(0.05, 0, 0);
      m.body.scale.set(1, 1, 1);
      m.root.updateMatrixWorld(true);
      for (const s of [-1, 1]) {
        const ph = cyc + (s > 0 ? 0 : Math.PI);
        const up = (s > 0 ? 0.98 : 0.78) + Math.sin(ph) * 0.1 * slideSpeed;
        const w = new THREE.Vector3(ROPE_X, hipY + up, ROPE_Z);
        m.arms[s].reach(m.body.worldToLocal(w));
      }
      // one leg wraps the rope, the other dangles and kicks a little
      const foot = m.root.worldToLocal(new THREE.Vector3(ROPE_X + 0.02, hipY - 0.28, ROPE_Z));
      m.legs[1].reach(foot);
      m.legs[-1].reach(new THREE.Vector3(-0.12, -0.36 + Math.sin(t * 2.2) * 0.03, 0.06 + Math.sin(t * 2.2) * 0.06));
      m.legs[1].boot.rotation.set(0.3, 0, -0.4);
      m.legs[-1].boot.rotation.set(0.2, 0, 0);
      m.head.rotation.set(0.25, -0.2 + Math.sin(t * 0.9) * 0.25, 0.1); // peeking down to see where he's going
      m.smile.visible = true;
      m.open.visible = false;
    } else if (phase === 'fall') {
      m.root.position.x = ROPE_X - 0.26 - k * 0.12;
      m.root.rotation.set(0, -0.15 + k * 0.15, 0);
      m.body.rotation.set(0.05, 0, 0);
      for (const s of [-1, 1]) m.arms[s].reach(new THREE.Vector3(s * (0.3 + k * 0.15), 0.6 + k * 0.1, 0.1));
      for (const s of [-1, 1]) m.legs[s].reach(new THREE.Vector3(s * 0.12, -0.34, 0.04));
      for (const s of [-1, 1]) m.legs[s].boot.rotation.set(0, 0, 0);
      m.head.rotation.set(0.1, 0, 0);
      m.smile.visible = false;
      m.open.visible = true;
    } else {
      // land: squash, then spring up into a cheer with both arms up
      const squash = Math.exp(-k * 9) * Math.sin(k * 14) * 0.18;
      m.root.position.x = ROPE_X - 0.38;
      m.root.rotation.set(0, 0, 0);
      m.body.scale.set(1 + squash * 0.6, 1 - squash, 1 + squash * 0.6);
      const cheer = smooth((k - 0.12) / 0.3);
      const bounce = reduceMotion ? 0 : Math.max(0, Math.sin(clamp((k - 0.15) / 0.5) * Math.PI)) * 0.12;
      m.root.position.y = STAND + bounce;
      m.body.rotation.set(-0.05 * cheer, 0, 0);
      for (const s of [-1, 1]) {
        const wave = Math.sin(t * 9 + (s > 0 ? 0 : 1)) * 0.06 * cheer;
        m.arms[s].reach(new THREE.Vector3(s * (0.36 - 0.1 * cheer), 0.25 + 0.6 * cheer + wave, 0.08));
      }
      for (const s of [-1, 1]) {
        m.legs[s].reach(new THREE.Vector3(s * 0.13, -0.3 + squash * 0.5 + bounce * 0, 0.04));
        m.legs[s].boot.rotation.set(0, 0, 0);
      }
      m.head.rotation.set(-0.15 * cheer, 0, 0);
      m.smile.visible = cheer < 0.5;
      m.open.visible = cheer >= 0.5;
    }
  }

  function draw(t, dt) {
    // ease the miner towards the loading progress; keep him moving a little
    // even while loading pauses, but never more than a bit past the real progress
    const creep = Math.min(target + 0.12, 0.92, (t - (start ?? t)) * 0.06);
    const goal = Math.max(target, creep);
    shown += (goal - shown) * (1 - Math.exp(-dt * (target >= 1 ? 6 : 2.2)));
    if (target >= 1 && shown > 0.985 && finishAt === null) finishAt = t;

    let hipY;
    if (finishAt === null) {
      hipY = TOP + (HANG - TOP) * smooth(shown) ** 0.9;
      pose(t, hipY, 'rope', 0);
    } else {
      const since = t - finishAt;
      if (since < DROP) {
        const k = since / DROP;
        hipY = HANG + (STAND - HANG) * k * k;
        pose(t, hipY, 'fall', k);
      } else {
        const k = (since - DROP) / 1.0;
        if (!landed) {
          landed = t;
          landHook?.();
        }
        hipY = STAND;
        pose(t, hipY, 'land', k);
        if (k >= 0.35 && finishResolve) {
          finishResolve();
          finishResolve = null;
        }
      }
    }
    // dust puff on landing
    const lk = landed ? (t - landed) / 0.8 : -1;
    for (const m of puffs) {
      if (lk < 0 || lk > 1) {
        m.material.opacity = 0;
        continue;
      }
      const d = 0.15 + lk * 0.7;
      m.position.set(Math.cos(m.userData.a) * d, 0.08 + lk * 0.12, Math.sin(m.userData.a) * d * 0.6);
      m.scale.setScalar(0.5 + lk * 1.1);
      m.material.opacity = 0.35 * (1 - lk) * (1 - lk);
    }
    // the rope sways with the miner
    shaft.ropePivot.rotation.z = reduceMotion ? 0 : Math.sin(t * 1.3) * 0.004;
    shaft.glow.intensity = 4 + Math.sin(t * 7) * 0.25 + Math.sin(t * 13) * 0.15;
    const pos = motesGeo.attributes.position;
    for (let i = 0; i < MOTES; i++) {
      let y = pos.getY(i) + dt * 0.08;
      if (y > 8) y = 0;
      pos.setY(i, y);
    }
    pos.needsUpdate = true;

    // camera follows the miner down, then settles on the floor
    const narrow = camera.aspect < 0.8;
    const look = Math.max(narrow ? 0.7 : 0.85, hipY + (narrow ? -0.25 : 0.1));
    camY += (look - camY) * (1 - Math.exp(-dt * 5));
    const dist = narrow ? 5.4 : 4.2;
    const swing = reduceMotion ? 0 : Math.sin(t * 0.25) * 0.15;
    camera.position.set(0.7 + swing, camY + 0.6, dist);
    camera.lookAt(0.05, camY - (narrow ? 0.2 : 0), 0);
    renderer.render(scene, camera);
  }

  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    if (forced !== null) return;
    const t = now / 1000;
    if (start === null) start = t;
    const dt = Math.min(0.05, last ? t - last : 0.016);
    last = t;
    draw(t, dt);
  }
  raf = requestAnimationFrame(frame);

  return {
    setProgress(p) {
      target = Math.max(target, clamp(p));
    },
    // Resolves once the miner has landed and cheered.
    finish() {
      target = 1;
      return new Promise((res) => {
        finishResolve = res;
      });
    },
    onLand(fn) {
      landHook = fn;
    },
    // For previews and tests: show the scene at a loading progress, or landed.
    at(t, p, landK = null) {
      forced = t;
      target = p;
      shown = p;
      start = 0;
      if (landK !== null) {
        finishAt = t - DROP - landK;
        landed = finishAt + DROP;
      } else finishAt = null;
      camY = Math.max(camera.aspect < 0.8 ? 0.7 : 0.85, TOP + (HANG - TOP) * smooth(p) ** 0.9 + (camera.aspect < 0.8 ? -0.25 : 0.1));
      draw(t, 0.016);
    },
    dispose() {
      running = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      scene.traverse((o) => {
        o.geometry?.dispose?.();
        if (o.material) [].concat(o.material).forEach((m) => {
          m.map?.dispose();
          m.dispose();
        });
      });
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
