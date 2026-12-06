// 3D models built from primitives, shared by the treasure renders and the mine
// scene. Everything is procedural so there are no model files to download.
import * as THREE from 'three';
import { RoundedBoxGeometry } from '../vendor/three/RoundedBoxGeometry.js';

// Small deterministic noise so rocks and nuggets look the same every time.
function hash(x, y, z) {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

export function lumpy(geometry, amount, seed = 1) {
  const pos = geometry.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = hash(Math.round(v.x * 40) + seed, Math.round(v.y * 40), Math.round(v.z * 40));
    v.multiplyScalar(1 + (n - 0.5) * amount);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// Materials ------------------------------------------------------------------

export const mat = {
  gold: () => new THREE.MeshStandardMaterial({ color: 0xe8a524, metalness: 1, roughness: 0.22 }),
  silver: () => new THREE.MeshStandardMaterial({ color: 0xdfe4ea, metalness: 1, roughness: 0.18 }),
  steel: () => new THREE.MeshStandardMaterial({ color: 0x8d969e, metalness: 0.9, roughness: 0.38 }),
  darkSteel: () => new THREE.MeshStandardMaterial({ color: 0x3b3f44, metalness: 0.8, roughness: 0.5 }),
  brass: () => new THREE.MeshStandardMaterial({ color: 0xc9953f, metalness: 1, roughness: 0.3 }),
  wood: (c = 0x8a5a35) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, metalness: 0 }),
  gem: (color, extra = {}) =>
    new THREE.MeshPhysicalMaterial({
      color,
      metalness: 0.35,
      roughness: 0.04,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      iridescence: 0.35,
      envMapIntensity: 2.2,
      flatShading: true,
      ...extra,
    }),
};

// A brilliant-cut stone: a table on top, a crown, a girdle and a pointed pavilion.
function brilliant(material, { segments = 12, width = 1, crown = 0.42, pavilion = 0.95 } = {}) {
  const pts = [
    new THREE.Vector2(0.0001, crown),
    new THREE.Vector2(width * 0.56, crown),
    new THREE.Vector2(width, 0.06),
    new THREE.Vector2(width, -0.02),
    new THREE.Vector2(0.0001, -pavilion),
  ];
  const geo = new THREE.LatheGeometry(pts, segments);
  return new THREE.Mesh(geo, material);
}

// Treasures -------------------------------------------------------------------

export function diamond() {
  const g = new THREE.Group();
  const stone = brilliant(mat.gem(0xdff2ff, { iridescence: 1, metalness: 0.92, envMapIntensity: 3.5 }), { segments: 16 });
  stone.rotation.set(0.35, 0, -0.22);
  g.add(stone);
  return g;
}

export function ruby() {
  const g = new THREE.Group();
  const stone = brilliant(mat.gem(0xd01845, { metalness: 0.45, iridescence: 0.15 }), { segments: 10, crown: 0.38, pavilion: 0.85 });
  stone.scale.set(1, 1, 0.78);
  stone.rotation.set(0.4, 0, 0.2);
  g.add(stone);
  return g;
}

export function crystal() {
  const g = new THREE.Group();
  const material = mat.gem(0x9d72f0, { metalness: 0.25, iridescence: 0.5 });
  const shard = (h, r, x, z, tiltX, tiltZ) => {
    const s = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.05, h, 6), material);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(r, r * 1.6, 6), material);
    tip.position.y = h / 2 + r * 0.8;
    s.add(body, tip);
    s.position.set(x, h / 2 - 0.6, z);
    s.rotation.set(tiltX, 0, tiltZ);
    g.add(s);
  };
  shard(1.25, 0.26, 0, 0, 0, 0);
  shard(0.85, 0.2, 0.36, 0.08, 0.1, -0.5);
  shard(0.75, 0.19, -0.36, 0.05, -0.1, 0.48);
  shard(0.55, 0.15, 0.05, 0.34, 0.55, -0.1);
  const base = new THREE.Mesh(lumpy(new THREE.IcosahedronGeometry(0.55, 1), 0.35, 3), new THREE.MeshStandardMaterial({ color: 0x5a4f62, roughness: 0.9, flatShading: true }));
  base.scale.set(1.1, 0.35, 0.9);
  base.position.y = -0.62;
  g.add(base);
  return g;
}

export function nugget(seed = 1, scale = 1, material = mat.gold()) {
  const m = new THREE.Mesh(lumpy(new THREE.IcosahedronGeometry(0.62 * scale, 2), 0.55, seed), material);
  m.scale.set(1.15, 0.72, 0.95);
  return m;
}

export function gold() {
  const g = new THREE.Group();
  const material = mat.gold();
  const a = nugget(1, 1, material);
  const b = nugget(7, 0.62, material);
  b.position.set(0.62, -0.18, 0.25);
  const c = nugget(13, 0.5, material);
  c.position.set(-0.6, -0.22, 0.2);
  g.add(a, b, c);
  return g;
}

export function ingot(material) {
  // A cast bar: wider at the base than on top.
  const geo = new THREE.CylinderGeometry(0.72, 1, 0.55, 4, 1);
  geo.rotateY(Math.PI / 4);
  geo.scale(1.25, 1, 0.62);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, material);
  m.material.flatShading = true;
  return m;
}

export function silver() {
  const g = new THREE.Group();
  const material = mat.silver();
  const a = ingot(material);
  const b = ingot(material);
  b.position.set(0.2, 0.56, 0.05);
  b.rotation.y = 0.18;
  a.position.y = -0.2;
  b.position.y = 0.34;
  g.add(a, b);
  g.rotation.y = -0.35;
  return g;
}

export function torch() {
  const g = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 1.5, 12), mat.wood(0x7a4f2e));
  handle.position.y = -0.35;
  const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.42, 14), new THREE.MeshStandardMaterial({ color: 0x4a3426, roughness: 1 }));
  wrap.position.y = 0.42;
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.035, 8, 20), mat.darkSteel());
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.22;
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xff7a1f, toneMapped: false });
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 16), flameMat);
  flame.scale.set(1, 1.9, 1);
  flame.position.y = 0.92;
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffd25a, toneMapped: false }));
  core.scale.set(1, 1.7, 1);
  core.position.set(0, 0.82, 0.12);
  g.add(handle, wrap, band, flame, core);
  g.rotation.z = -0.38;
  g.userData.flame = flame;
  return g;
}

export function pickaxe() {
  const g = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 1.9, 12), mat.wood());
  handle.position.y = -0.25;
  // The head: a crescent, thick in the middle and pointed at both ends.
  const shape = new THREE.Shape();
  shape.moveTo(-1.05, -0.05);
  shape.quadraticCurveTo(0, 0.62, 1.05, -0.05);
  shape.quadraticCurveTo(0, 0.28, -1.05, -0.05);
  const head = new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.04, bevelSegments: 3, curveSegments: 24 }),
    mat.steel()
  );
  head.geometry.center();
  head.position.y = 0.72;
  const collar = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.3, 0.3, 3, 0.05), mat.darkSteel());
  collar.position.y = 0.66;
  g.add(handle, head, collar);
  g.rotation.z = 0.55;
  return g;
}

export function fossil() {
  const g = new THREE.Group();
  const stone = new THREE.Mesh(
    lumpy(new THREE.CylinderGeometry(1, 1.05, 0.34, 28, 2), 0.12, 5),
    new THREE.MeshStandardMaterial({ color: 0xcdb89a, roughness: 0.95, flatShading: true })
  );
  g.add(stone);
  // The ammonite: a spiral ridge with ribs across it.
  const pts = [];
  for (let t = 0; t <= 1; t += 0.01) {
    const a = t * Math.PI * 5.2;
    const r = 0.08 + t * 0.72;
    pts.push(new THREE.Vector3(Math.cos(a) * r, 0.18, Math.sin(a) * r));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const shellMat = new THREE.MeshStandardMaterial({ color: 0xa98863, roughness: 0.7, metalness: 0.05 });
  const ridge = new THREE.Mesh(new THREE.TubeGeometry(curve, 220, 0.075, 10, false), shellMat);
  g.add(ridge);
  for (let k = 8; k < 100; k += 3) {
    const t = k / 100;
    const p = curve.getPointAt(t);
    const rib = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.08 + t * 0.12, 4, 8), shellMat);
    rib.position.copy(p);
    rib.position.y += 0.03;
    rib.lookAt(0, p.y, 0);
    rib.rotateX(Math.PI / 2);
    g.add(rib);
  }
  g.rotation.x = 0.95;
  return g;
}

export function dynamite() {
  const g = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ color: 0xc23a2b, roughness: 0.55 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0xe9dcc4, roughness: 0.8 });
  const stick = (x, z) => {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.5, 20), red);
    s.position.set(x, 0, z);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.04, 20), capMat);
    cap.position.set(x, 0.76, z);
    g.add(s, cap);
  };
  stick(-0.44, 0.05);
  stick(0, -0.12);
  stick(0.44, 0.05);
  stick(-0.22, 0.32);
  stick(0.22, 0.32);
  const tape = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.18, 32, 1, true), new THREE.MeshStandardMaterial({ color: 0x24201d, roughness: 0.6, side: THREE.DoubleSide }));
  tape.scale.set(1, 1, 0.72);
  tape.position.set(0, -0.1, 0.1);
  g.add(tape);
  const fuse = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.76, -0.12), new THREE.Vector3(0.05, 1.05, -0.05), new THREE.Vector3(0.32, 1.2, 0.05), new THREE.Vector3(0.52, 1.12, 0.1)]), 30, 0.035, 8),
    new THREE.MeshStandardMaterial({ color: 0x6e6259, roughness: 0.9 })
  );
  const spark = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), new THREE.MeshStandardMaterial({ color: 0xfff1b8, emissive: 0xffb340, emissiveIntensity: 4 }));
  spark.position.set(0.54, 1.12, 0.1);
  g.add(fuse, spark);
  g.rotation.set(0.25, 0, -0.18);
  g.userData.spark = spark;
  return g;
}

// Power-ups -------------------------------------------------------------------

export function compass() {
  const g = new THREE.Group();
  const caseMesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.28, 48), mat.brass());
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.07, 12, 48), mat.brass());
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.15;
  const face = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.86, 0.02, 48), new THREE.MeshStandardMaterial({ color: 0xf2eadb, roughness: 0.6 }));
  face.position.y = 0.15;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.72, 48), new THREE.MeshBasicMaterial({ color: 0x6b5a44 }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.165;
  const needle = (color, dir) => {
    const n = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.66, 4), new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.3 }));
    n.scale.set(1, 1, 0.35);
    n.rotation.z = (dir * Math.PI) / 2;
    n.position.set(dir * -0.33, 0.2, 0);
    return n;
  };
  const needles = new THREE.Group();
  needles.add(needle(0xc8302a, -1), needle(0x3b3f44, 1));
  needles.rotation.y = 0.7;
  const pin = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), mat.brass());
  pin.position.y = 0.21;
  const glass = new THREE.Mesh(
    new THREE.SphereGeometry(0.9, 40, 16, 0, Math.PI * 2, 0, 0.45),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0, transmission: 0, transparent: true, opacity: 0.12, clearcoat: 1 })
  );
  glass.position.y = -0.18;
  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.05, 10, 24), mat.brass());
  bow.position.set(0, 0, -1.12);
  bow.rotation.x = Math.PI / 2;
  g.add(caseMesh, rim, face, ring, needles, pin, glass, bow);
  g.rotation.x = 0.62;
  return g;
}

function mapTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 192;
  const x = c.getContext('2d');
  x.fillStyle = '#e8d6ae';
  x.fillRect(0, 0, 256, 192);
  for (let i = 0; i < 900; i++) {
    x.fillStyle = `rgba(120,85,40,${Math.random() * 0.06})`;
    x.fillRect(Math.random() * 256, Math.random() * 192, 3, 3);
  }
  x.strokeStyle = 'rgba(90,64,36,.55)';
  x.lineWidth = 3;
  x.setLineDash([9, 8]);
  x.beginPath();
  x.moveTo(28, 160);
  x.bezierCurveTo(80, 120, 60, 60, 130, 70);
  x.bezierCurveTo(190, 80, 170, 130, 205, 52);
  x.stroke();
  x.setLineDash([]);
  x.strokeStyle = '#b3261e';
  x.lineWidth = 7;
  x.lineCap = 'round';
  x.beginPath();
  x.moveTo(193, 38);
  x.lineTo(219, 64);
  x.moveTo(219, 38);
  x.lineTo(193, 64);
  x.stroke();
  x.strokeStyle = 'rgba(90,64,36,.35)';
  x.lineWidth = 2;
  x.strokeRect(10, 10, 236, 172);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function treasureMap() {
  const g = new THREE.Group();
  const geo = new THREE.PlaneGeometry(2, 1.5, 24, 4);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    pos.setZ(i, Math.sin(x * 2.2) * 0.07);
  }
  geo.computeVertexNormals();
  const sheet = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: mapTexture(), roughness: 0.9, side: THREE.DoubleSide }));
  const rollMat = new THREE.MeshStandardMaterial({ color: 0xd6c08f, roughness: 0.85 });
  const roll = (x) => {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 1.6, 20), rollMat);
    r.position.set(x, 0, 0.1);
    return r;
  };
  g.add(sheet, roll(-1.05), roll(1.05));
  g.rotation.set(-0.75, 0.25, 0.12);
  return g;
}

export function heart() {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.9);
  shape.bezierCurveTo(-0.2, -0.65, -1, -0.25, -1, 0.25);
  shape.bezierCurveTo(-1, 0.75, -0.4, 0.95, 0, 0.5);
  shape.bezierCurveTo(0.4, 0.95, 1, 0.75, 1, 0.25);
  shape.bezierCurveTo(1, -0.25, 0.2, -0.65, 0, -0.9);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.3, bevelEnabled: true, bevelThickness: 0.22, bevelSize: 0.2, bevelSegments: 8, curveSegments: 32 });
  geo.center();
  const m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: 0xe0413a, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.1 }));
  const g = new THREE.Group();
  g.add(m);
  g.rotation.set(0.15, -0.35, 0);
  return g;
}

// A treasure chest. Returns the group; the lid is group.userData.lid.
export function chest() {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.7 });
  const trim = mat.brass();
  const base = new THREE.Mesh(new RoundedBoxGeometry(2.2, 1.1, 1.4, 4, 0.06), wood);
  base.position.y = 0.55;
  g.add(base);
  // Inside: a dark hollow so the treasure shows up.
  const inside = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.05, 1.22), new THREE.MeshStandardMaterial({ color: 0x24160d, roughness: 1 }));
  inside.position.y = 1.1;
  g.add(inside);
  for (const x of [-0.85, 0.85]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.14, 1.44), trim);
    band.position.set(x, 0.55, 0);
    g.add(band);
  }
  const rim = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.1, 1.44), trim);
  rim.position.y = 1.08;
  g.add(rim);
  const lock = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.38, 0.1, 3, 0.04), trim);
  lock.position.set(0, 0.85, 0.72);
  g.add(lock);
  // The lid, hinged along the back edge.
  const hinge = new THREE.Group();
  hinge.position.set(0, 1.1, -0.7);
  const lidGeo = new THREE.CylinderGeometry(0.7, 0.7, 2.2, 32, 1, false, 0, Math.PI);
  lidGeo.rotateZ(Math.PI / 2);
  lidGeo.rotateX(-Math.PI / 2);
  const lid = new THREE.Mesh(lidGeo, wood);
  lid.position.z = 0.7;
  hinge.add(lid);
  for (const x of [-0.85, 0.85]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 0.14, 32, 1, true, 0, Math.PI), trim);
    band.geometry.rotateZ(Math.PI / 2);
    band.geometry.rotateX(-Math.PI / 2);
    band.material = trim;
    band.position.set(x, 0, 0.7);
    hinge.add(band);
  }
  g.add(hinge);
  g.userData.lid = hinge;
  g.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

function minerPreview(helmet) {
  return () => {
    const m = miner({ helmet });
    const head = m.head;
    head.remove(m.beam, m.lamp, m.lamp.target);
    head.parent?.remove(head);
    head.position.set(0, 0, 0);
    head.rotation.set(0.1, -0.5, 0);
    return head;
  };
}
function cartPreview(style) {
  return () => {
    const c = cart({ style });
    c.rotation.y = -0.6;
    return c;
  };
}
function prospectorPack() {
  const g = new THREE.Group();
  const c = compass();
  c.position.set(-0.7, 0.2, 0.2);
  c.scale.setScalar(0.75);
  const m = treasureMap();
  m.position.set(0.6, -0.1, -0.3);
  m.scale.setScalar(0.8);
  g.add(m, c);
  return g;
}

export const BUILDERS = {
  dynamite,
  gold,
  silver,
  torch,
  pickaxe,
  crystal,
  fossil,
  ruby,
  diamond,
  compass,
  map: treasureMap,
  heart,
  chest,
  pack: prospectorPack,
  'helmet-classic': minerPreview('classic'),
  'helmet-ember': minerPreview('ember'),
  'helmet-cobalt': minerPreview('cobalt'),
  'helmet-frost': minerPreview('frost'),
  'helmet-golden': minerPreview('golden'),
  'cart-timber': cartPreview('timber'),
  'cart-iron': cartPreview('iron'),
  'cart-copper': cartPreview('copper'),
  'cart-golden': cartPreview('golden'),
};

// Shop styles ------------------------------------------------------------------

export const HELMETS = {
  classic: { color: 0xf2b632, metalness: 0.1, roughness: 0.35 },
  ember: { color: 0xc8402e, metalness: 0.1, roughness: 0.35 },
  cobalt: { color: 0x2f62b8, metalness: 0.15, roughness: 0.3 },
  frost: { color: 0xeef1f4, metalness: 0.05, roughness: 0.3 },
  golden: { color: 0xe8a524, metalness: 1, roughness: 0.2 },
};
export const CARTS = {
  timber: { color: 0x5b3d2a, metalness: 0.2, roughness: 0.75 },
  iron: { color: 0x4a5058, metalness: 0.85, roughness: 0.4 },
  copper: { color: 0xb5653a, metalness: 0.9, roughness: 0.3 },
  golden: { color: 0xe0a32c, metalness: 1, roughness: 0.22 },
};

// The miner --------------------------------------------------------------------

export function miner({ helmet = 'classic' } = {}) {
  const skin = new THREE.MeshStandardMaterial({ color: 0xe0a67f, roughness: 0.7 });
  const overalls = new THREE.MeshStandardMaterial({ color: 0x2e4a6b, roughness: 0.85 });
  const shirt = new THREE.MeshStandardMaterial({ color: 0xb5562f, roughness: 0.9 });
  const boots = new THREE.MeshStandardMaterial({ color: 0x3a2a1f, roughness: 0.7 });
  const hatMat = new THREE.MeshStandardMaterial({ ...(HELMETS[helmet] || HELMETS.classic) });
  const beard = new THREE.MeshStandardMaterial({ color: 0x5a3b26, roughness: 1 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1b1612, roughness: 0.5 });

  const root = new THREE.Group();
  const hips = new THREE.Group();
  hips.position.y = 0.95;
  root.add(hips);

  const leg = (side) => {
    const l = new THREE.Group();
    l.position.set(0.17 * side, 0, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.42, 6, 12), overalls);
    thigh.position.y = -0.3;
    const knee = new THREE.Group();
    knee.position.y = -0.55;
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.3, 6, 12), overalls);
    shin.position.y = -0.2;
    const boot = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.18, 0.42, 3, 0.07), boots);
    boot.position.set(0, -0.37, 0.07);
    knee.add(shin, boot);
    l.add(thigh, knee);
    l.userData.knee = knee;
    hips.add(l);
    return l;
  };
  const legL = leg(-1);
  const legR = leg(1);

  const torso = new THREE.Group();
  hips.add(torso);
  const belly = new THREE.Mesh(new THREE.CapsuleGeometry(0.33, 0.42, 8, 18), shirt);
  belly.position.y = 0.42;
  belly.scale.set(1.05, 1, 0.82);
  const bib = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.42, 0.1, 3, 0.04), overalls);
  bib.position.set(0, 0.36, 0.26);
  const pants = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 0.12, 8, 18), overalls);
  pants.position.y = 0.1;
  pants.scale.set(1.04, 1, 0.84);
  const strapL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.4, 0.05), overalls);
  strapL.position.set(-0.16, 0.66, 0.24);
  strapL.rotation.x = -0.25;
  const strapR = strapL.clone();
  strapR.position.x = 0.16;
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.035, 8, 30), new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.6 }));
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.02, 0.84, 1);
  belt.position.y = 0.2;
  torso.add(belly, bib, pants, strapL, strapR, belt);

  const arm = (side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(0.42 * side, 0.72, 0);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.32, 6, 12), shirt);
    upper.position.y = -0.2;
    const elbow = new THREE.Group();
    elbow.position.y = -0.4;
    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.28, 6, 12), shirt);
    fore.position.y = -0.17;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), skin);
    hand.position.y = -0.38;
    elbow.add(fore, hand);
    shoulder.add(upper, elbow);
    shoulder.userData.elbow = elbow;
    shoulder.userData.hand = hand;
    shoulder.rotation.z = 0.18 * side;
    torso.add(shoulder);
    return shoulder;
  };
  const armL = arm(-1);
  const armR = arm(1);

  const head = new THREE.Group();
  head.position.y = 1.05;
  torso.add(head);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.28, 28, 20), skin);
  face.scale.set(1, 1.05, 0.95);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), skin);
  nose.position.set(0, -0.01, 0.27);
  const eye = (x) => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), dark);
    e.position.set(x, 0.06, 0.245);
    return e;
  };
  const beardMesh = new THREE.Mesh(new THREE.SphereGeometry(0.26, 20, 14, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55), beard);
  beardMesh.position.set(0, -0.04, 0.04);
  beardMesh.scale.set(1.05, 1.1, 1.05);
  const mustache = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.16, 4, 8), beard);
  mustache.rotation.z = Math.PI / 2;
  mustache.position.set(0, -0.08, 0.26);
  const hat = new THREE.Mesh(new THREE.SphereGeometry(0.32, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), hatMat);
  hat.position.y = 0.09;
  hat.scale.set(1, 0.9, 1.04);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.035, 32), hatMat);
  brim.position.set(0, 0.09, 0.04);
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.56), hatMat);
  ridge.position.set(0, 0.37, 0);
  ridge.rotation.x = 0.02;
  const lampBody = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.1, 20), mat.darkSteel());
  lampBody.rotation.x = Math.PI / 2;
  lampBody.position.set(0, 0.24, 0.31);
  const lampGlass = new THREE.Mesh(new THREE.CircleGeometry(0.07, 20), new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0xfff0c0, emissiveIntensity: 3 }));
  lampGlass.position.set(0, 0.24, 0.362);
  head.add(face, nose, eye(-0.1), eye(0.1), beardMesh, mustache, hat, brim, ridge, lampBody, lampGlass);

  // The head lamp: a spotlight plus a soft cone of light in the dust.
  const lamp = new THREE.SpotLight(0xffe3b0, 30, 9, 0.38, 0.6, 1.6);
  lamp.position.set(0, 0.24, 0.36);
  const lampTarget = new THREE.Object3D();
  lampTarget.position.set(0, 0.0, 3);
  head.add(lamp, lampTarget);
  lamp.target = lampTarget;
  const beamGeo = new THREE.ConeGeometry(0.9, 3.4, 32, 1, true);
  beamGeo.translate(0, -1.7, 0);
  beamGeo.rotateX(-Math.PI / 2);
  const beam = new THREE.Mesh(
    beamGeo,
    new THREE.MeshBasicMaterial({ color: 0xffe2a8, transparent: true, opacity: 0.03, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
  );
  beam.position.set(0, 0.24, 0.36);
  beam.rotation.x = 0.06;
  head.add(beam);

  // A pickaxe in the right hand.
  const pick = pickaxe();
  pick.rotation.set(0, 0, 0);
  pick.scale.setScalar(0.5);
  pick.position.set(0, -0.12, 0.05);
  pick.rotation.x = Math.PI / 2;
  armR.userData.hand.add(pick);

  root.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  beam.castShadow = false;
  return { root, hips, torso, head, armL, armR, legL, legR, lamp, beam, pick };
}

// The mine cart -------------------------------------------------------------------

export function cart({ style = 'timber', showLoad = true } = {}) {
  const g = new THREE.Group();
  const body = new THREE.Group();
  const finish = CARTS[style] || CARTS.timber;
  const plate = new THREE.MeshStandardMaterial({ ...finish });
  const iron = mat.darkSteel();
  // A tapered tub: wider on top, built from a four-sided cylinder.
  const tubGeo = new THREE.CylinderGeometry(1.05, 0.78, 0.9, 4, 1, true);
  tubGeo.rotateY(Math.PI / 4);
  tubGeo.scale(1, 1, 0.68);
  const tub = new THREE.Mesh(tubGeo, new THREE.MeshStandardMaterial({ ...finish, side: THREE.DoubleSide, flatShading: true }));
  const floor = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.05, 0.75), plate);
  floor.position.y = -0.43;
  body.add(tub, floor);
  // Iron bands round the top and middle.
  for (const [y, s] of [
    [0.44, 1.05],
    [0, 0.915],
  ]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(s + 0.03, s + 0.03, 0.08, 4, 1, true), new THREE.MeshStandardMaterial({ color: 0x3b3f44, metalness: 0.8, roughness: 0.45, side: THREE.DoubleSide, flatShading: true }));
    band.geometry.rotateY(Math.PI / 4);
    band.geometry.scale(1, 1, 0.68);
    band.position.y = y;
    body.add(band);
  }
  // Rivets on the long sides.
  const rivetGeo = new THREE.SphereGeometry(0.018, 8, 6);
  for (let k = -3; k <= 3; k++) {
    for (const z of [-1, 1]) {
      const r = new THREE.Mesh(rivetGeo, iron);
      r.position.set(k * 0.22, 0.22, z * 0.6);
      body.add(r);
    }
  }
  body.position.y = 0.72;
  g.add(body);
  // Load: ore with gold nuggets and gems on top.
  const load = new THREE.Group();
  const ore = new THREE.MeshStandardMaterial({ color: 0x4a4038, roughness: 0.95, flatShading: true });
  for (let k = 0; k < 9; k++) {
    const rock = new THREE.Mesh(lumpy(new THREE.IcosahedronGeometry(0.22 + (k % 3) * 0.05, 0), 0.4, k + 2), ore);
    rock.position.set(-0.6 + (k % 5) * 0.3, 0.02 + (k % 2) * 0.05, -0.18 + Math.floor(k / 5) * 0.3);
    load.add(rock);
  }
  const goldMat = mat.gold();
  [
    [-0.32, 0.2, 0.05, 0.42, 2],
    [0.25, 0.22, -0.06, 0.5, 5],
    [0.55, 0.14, 0.16, 0.36, 9],
  ].forEach(([x, y, z, s, seed]) => {
    const n = nugget(seed, s, goldMat);
    n.position.set(x, y, z);
    load.add(n);
  });
  const gemA = diamond();
  gemA.scale.setScalar(0.2);
  gemA.position.set(-0.05, 0.3, 0.12);
  const gemB = ruby();
  gemB.scale.setScalar(0.18);
  gemB.position.set(0.5, 0.28, -0.14);
  const gemC = crystal();
  gemC.scale.setScalar(0.22);
  gemC.position.set(-0.62, 0.3, -0.12);
  load.add(gemA, gemB, gemC);
  load.position.y = 1.08;
  g.add(load);
  load.visible = showLoad;
  // Wheels and axles.
  const wheels = [];
  for (const x of [-0.45, 0.45]) {
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 10), iron);
    axle.rotation.x = Math.PI / 2;
    axle.position.set(x, 0.2, 0);
    g.add(axle);
    for (const z of [-0.4, 0.4]) {
      const w = new THREE.Group();
      const tyre = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 24), iron);
      tyre.rotation.x = Math.PI / 2;
      const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.235, 0.025, 24), iron);
      flange.rotation.x = Math.PI / 2;
      flange.position.z = z > 0 ? -0.04 : 0.04;
      w.add(tyre, flange);
      w.position.set(x, 0.2, z);
      g.add(w);
      wheels.push(w);
    }
  }
  g.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  g.userData.wheels = wheels;
  return g;
}

// A timber frame that holds up the tunnel.
export function timberFrame(width = 4.4, height = 3.3) {
  const g = new THREE.Group();
  const wood = mat.wood(0x6b4429);
  wood.flatShading = true;
  const post = (x) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.26, height, 0.26), wood);
    p.position.set(x, height / 2, 0);
    p.rotation.z = -x * 0.012;
    return p;
  };
  const beam = new THREE.Mesh(new THREE.BoxGeometry(width + 0.5, 0.3, 0.3), wood);
  beam.position.y = height + 0.1;
  g.add(post(-width / 2), post(width / 2), beam);
  g.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

export function lantern() {
  const g = new THREE.Group();
  const frame = mat.darkSteel();
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.24, 16), new THREE.MeshStandardMaterial({ color: 0xffd58a, emissive: 0xffa94a, emissiveIntensity: 2.5 }));
  const top = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.12, 16), frame);
  top.position.y = 0.18;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.04, 16), frame);
  base.position.y = -0.14;
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 16), frame);
  hook.position.y = 0.28;
  g.add(glass, top, base, hook);
  return g;
}
