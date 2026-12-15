// 3D models built from primitives, shared by the treasure renders and the mine
// scene. Everything is procedural so there are no model files to download.
import * as THREE from 'three';
import { hardHat, dynamiteBundle, brassCompass, parchmentMap } from './props.js';
import { timberTexture } from './textures.js';
import { RoundedBoxGeometry } from '../vendor/three/RoundedBoxGeometry.js';
import { stone, platinum, silverBar } from './gems.js';
import { ancientChest, pharaohMask, dragonEgg, mountainCrown } from './mythicals.js';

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
  silver: () => new THREE.MeshStandardMaterial({ color: 0xc9daf0, metalness: 1, roughness: 0.18 }), // cool steel-blue silver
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

export function nugget(seed = 1, scale = 1, material = mat.gold(), detail = 2) {
  const m = new THREE.Mesh(lumpy(new THREE.IcosahedronGeometry(0.62 * scale, detail), 0.55, seed), material);
  m.scale.set(1.15, 0.72, 0.95);
  return m;
}

// A smooth cast nugget: a sphere pushed in and out by gentle waves, so it
// reads as poured, polished gold rather than a crumpled low-poly rock.
function smoothNugget(seed, scale, material) {
  // (a sphere with shared vertices, so the normals stay smooth)
  const geo = new THREE.SphereGeometry(0.62 * scale, 72, 54);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const a = 1.7 + (seed % 5) * 0.3;
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n =
      Math.sin(v.x * a * 2.1 + seed) * 0.5 +
      Math.sin(v.y * a * 2.7 + seed * 1.7) * 0.35 +
      Math.sin(v.z * a * 3.3 + seed * 0.6) * 0.3 +
      Math.sin((v.x + v.z) * a * 5.1 + seed) * 0.16 +
      Math.sin((v.y - v.x) * a * 7.3 + seed * 2.3) * 0.08;
    v.multiplyScalar(1 + n * 0.24);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, material);
  m.scale.set(1.15, 0.72, 0.95);
  return m;
}

export function gold() {
  const g = new THREE.Group();
  // Smooth, polished nuggets with a clearcoat, like the platinum bar's finish.
  const material = new THREE.MeshPhysicalMaterial({ color: 0xf0ad2a, metalness: 1, roughness: 0.16, clearcoat: 0.6, clearcoatRoughness: 0.1, envMapIntensity: 1.8 });
  const a = smoothNugget(1, 1, material);
  const b = smoothNugget(7, 0.62, material);
  b.position.set(0.62, -0.18, 0.25);
  const c = smoothNugget(13, 0.5, material);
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
    lumpy(new THREE.CylinderGeometry(1, 1.05, 0.34, 64, 4), 0.1, 5),
    new THREE.MeshPhysicalMaterial({ color: 0xdcb27a, roughness: 0.75, clearcoat: 0.25, clearcoatRoughness: 0.5 })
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
  // The shell is polished, as a fossil on a collector's shelf.
  const shellMat = new THREE.MeshPhysicalMaterial({ color: 0x9a5f2c, roughness: 0.35, metalness: 0.1, clearcoat: 0.8, clearcoatRoughness: 0.15, envMapIntensity: 1.4 });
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
  const outline = (k) => {
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.9 * k);
    shape.bezierCurveTo(-0.2 * k, -0.65 * k, -1 * k, -0.25 * k, -1 * k, 0.25 * k);
    shape.bezierCurveTo(-1 * k, 0.75 * k, -0.4 * k, 0.95 * k, 0, 0.5 * k);
    shape.bezierCurveTo(0.4 * k, 0.95 * k, 1 * k, 0.75 * k, 1 * k, 0.25 * k);
    shape.bezierCurveTo(1 * k, -0.25 * k, 0.2 * k, -0.65 * k, 0, -0.9 * k);
    return shape;
  };
  const g = new THREE.Group();
  // A faceted ruby heart set in a thin gold frame.
  const geo = new THREE.ExtrudeGeometry(outline(1), { depth: 0.34, bevelEnabled: true, bevelThickness: 0.26, bevelSize: 0.2, bevelSegments: 3, curveSegments: 14 });
  geo.center();
  const stone = new THREE.Mesh(
    geo.toNonIndexed(),
    new THREE.MeshPhysicalMaterial({ color: 0xa8001c, emissive: 0x3a0008, roughness: 0.1, metalness: 0.55, clearcoat: 0.5, clearcoatRoughness: 0.05, iridescence: 0.2, envMapIntensity: 1.3, flatShading: true })
  );
  stone.geometry.computeVertexNormals();
  g.add(stone);
  const frameGeo = new THREE.ExtrudeGeometry(outline(1.24), { depth: 0.14, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 4, curveSegments: 32 });
  frameGeo.center();
  const frame = new THREE.Mesh(frameGeo, new THREE.MeshStandardMaterial({ color: 0xf4b83a, metalness: 1, roughness: 0.28, envMapIntensity: 1.4 }));
  frame.position.z = -0.12;
  g.add(frame);
  // A bright glint on the upper left lobe.
  const glint = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }));
  glint.scale.set(1.5, 0.8, 0.3);
  glint.position.set(-0.5, 0.35, 0.42);
  glint.rotation.z = 0.6;
  g.add(glint);
  g.rotation.set(0.1, -0.18, 0);
  return g;
}

// Wood grain painted on a canvas: planks with streaks and knots.
let woodTex = null;
function woodTexture() {
  if (woodTex || typeof document === 'undefined') return woodTex;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const x = c.getContext('2d');
  const planks = 5;
  for (let p = 0; p < planks; p++) {
    const y0 = (p * 512) / planks;
    const h = 512 / planks;
    const base = [118 + p * 7, 70 + p * 4, 38 + p * 2];
    x.fillStyle = `rgb(${base})`;
    x.fillRect(0, y0, 512, h);
    for (let k = 0; k < 70; k++) {
      const yy = y0 + Math.random() * h;
      x.strokeStyle = `rgba(${Math.random() < 0.5 ? '40,22,10' : '170,110,60'},${0.08 + Math.random() * 0.14})`;
      x.lineWidth = 0.6 + Math.random() * 1.8;
      x.beginPath();
      x.moveTo(0, yy);
      for (let xx = 0; xx <= 512; xx += 32) x.lineTo(xx, yy + Math.sin(xx * 0.02 + k) * 2.5);
      x.stroke();
    }
    if (Math.random() < 0.8) {
      const kx = 60 + Math.random() * 390;
      const ky = y0 + h * (0.3 + Math.random() * 0.4);
      const grad = x.createRadialGradient(kx, ky, 1, kx, ky, 11);
      grad.addColorStop(0, 'rgba(40,20,8,0.85)');
      grad.addColorStop(1, 'rgba(40,20,8,0)');
      x.fillStyle = grad;
      x.beginPath();
      x.ellipse(kx, ky, 16, 7, 0, 0, Math.PI * 2);
      x.fill();
    }
    x.fillStyle = 'rgba(20,10,4,0.85)';
    x.fillRect(0, y0, 512, 3);
  }
  woodTex = new THREE.CanvasTexture(c);
  woodTex.colorSpace = THREE.SRGBColorSpace;
  woodTex.anisotropy = 4;
  return woodTex;
}

// Scuffed sheet metal: light scratches, darker grime and rust at the edges.
// Used as a multiplier on the cart's own colour.
let metalTex = null;
function wornMetalTexture() {
  if (metalTex || typeof document === 'undefined') return metalTex;
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const x = c.getContext('2d');
  x.fillStyle = 'rgb(215,215,215)';
  x.fillRect(0, 0, S, S);
  let seed = 7;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 60; i++) {
    const gx = r() * S, gy = r() * S, rad = 10 + r() * 40;
    const g = x.createRadialGradient(gx, gy, 0, gx, gy, rad);
    g.addColorStop(0, `rgba(${r() < 0.4 ? '120,60,25' : '60,55,50'},${0.15 + r() * 0.2})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.fillRect(gx - rad, gy - rad, rad * 2, rad * 2);
  }
  for (let i = 0; i < 140; i++) {
    x.strokeStyle = `rgba(255,255,255,${0.15 + r() * 0.3})`;
    x.lineWidth = 0.5 + r();
    const sx = r() * S, sy = r() * S, a = r() * Math.PI, l = 6 + r() * 30;
    x.beginPath();
    x.moveTo(sx, sy);
    x.lineTo(sx + Math.cos(a) * l, sy + Math.sin(a) * l);
    x.stroke();
  }
  const edge = x.createLinearGradient(0, 0, 0, S);
  edge.addColorStop(0, 'rgba(90,45,20,0.45)');
  edge.addColorStop(0.12, 'rgba(90,45,20,0)');
  edge.addColorStop(0.85, 'rgba(70,40,20,0)');
  edge.addColorStop(1, 'rgba(70,40,20,0.55)');
  x.fillStyle = edge;
  x.fillRect(0, 0, S, S);
  metalTex = new THREE.CanvasTexture(c);
  metalTex.colorSpace = THREE.SRGBColorSpace;
  metalTex.anisotropy = 4;
  return metalTex;
}

// A gold coin with a raised rim.
export function coin(material = mat.gold()) {
  const g = new THREE.Group();
  const face = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.035, 28), material);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.162, 0.016, 6, 28), material);
  rim.rotation.x = Math.PI / 2;
  const boss = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.05, 6), material);
  g.add(face, rim, boss);
  return g;
}

// A cut gem in one of the treasure colours.
const GEM_COLOURS = [0xdff2ff, 0xd01845, 0x18b060, 0x2a5cff, 0x9d72f0];
export function gem(k = 0) {
  const c = GEM_COLOURS[k % GEM_COLOURS.length];
  const g = new THREE.Group();
  const stone = brilliant(mat.gem(c, c === 0xdff2ff ? { iridescence: 1, metalness: 0.92, envMapIntensity: 3.5 } : { metalness: 0.45 }), { segments: c === 0xdff2ff ? 16 : 10 });
  g.add(stone);
  return g;
}

// A treasure chest: planked wood, black iron straps with rivets, brass corners
// and a red velvet lining. Returns the group; the lid is group.userData.lid.
export function chest() {
  const g = new THREE.Group();
  const tex = woodTexture();
  const wood = new THREE.MeshStandardMaterial({ color: tex ? 0xffffff : 0x6b4226, map: tex, roughness: 0.75 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x1d1b1a, metalness: 0.85, roughness: 0.45 });
  const brass = mat.brass();
  const velvet = new THREE.MeshStandardMaterial({ color: 0x6e0f1a, roughness: 1 });
  const W = 2.2;
  const H = 1.1;
  const D = 1.4;
  const base = new THREE.Mesh(new RoundedBoxGeometry(W, H, D, 4, 0.05), wood);
  base.position.y = H / 2;
  g.add(base);
  const inside = new THREE.Mesh(new THREE.BoxGeometry(W - 0.16, 0.04, D - 0.16), velvet);
  inside.position.y = H + 0.001;
  g.add(inside);
  // Iron straps going round the body, with rivets.
  const rivet = new THREE.SphereGeometry(0.035, 10, 8);
  for (const x of [-0.7, 0.7]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.16, H + 0.04, D + 0.04), iron);
    band.position.set(x, H / 2, 0);
    g.add(band);
    for (const y of [0.18, 0.55, 0.92]) {
      const r = new THREE.Mesh(rivet, brass);
      r.position.set(x, y, D / 2 + 0.03);
      g.add(r);
    }
  }
  // Brass corner caps.
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      for (const y of [0, 1]) {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), brass);
        cap.position.set((x * W) / 2 - x * 0.09, y * H + (y ? -0.09 : 0.09), (z * D) / 2 - z * 0.09);
        cap.scale.setScalar(1.02);
        g.add(cap);
      }
  const rim = new THREE.Mesh(new THREE.BoxGeometry(W + 0.04, 0.08, D + 0.04), iron);
  rim.position.y = H - 0.02;
  g.add(rim);
  // The lock plate and keyhole.
  const lock = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.44, 0.08, 3, 0.03), brass);
  lock.position.set(0, H - 0.26, D / 2 + 0.04);
  const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.1, 12), iron);
  hole.rotation.x = Math.PI / 2;
  hole.position.set(0, H - 0.24, D / 2 + 0.06);
  g.add(lock, hole);
  // Side handles.
  for (const x of [-1, 1]) {
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.03, 8, 20, Math.PI), iron);
    handle.rotation.set(0, (x * Math.PI) / 2, Math.PI);
    handle.position.set((x * W) / 2 + x * 0.03, H * 0.62, 0);
    g.add(handle);
  }
  // The lid, hinged along the back edge.
  const hinge = new THREE.Group();
  hinge.position.set(0, H, -D / 2);
  const lidGeo = new THREE.CylinderGeometry(D / 2, D / 2, W, 32, 1, false, 0, Math.PI);
  lidGeo.rotateZ(Math.PI / 2);
  lidGeo.rotateX(-Math.PI / 2);
  const lid = new THREE.Mesh(lidGeo, wood);
  lid.position.z = D / 2;
  hinge.add(lid);
  const lining = new THREE.Mesh(new THREE.CylinderGeometry(D / 2 - 0.05, D / 2 - 0.05, W - 0.1, 24, 1, true, 0, Math.PI), velvet);
  lining.geometry.rotateZ(Math.PI / 2);
  lining.geometry.rotateX(-Math.PI / 2);
  lining.material = velvet.clone();
  lining.material.side = THREE.BackSide;
  lining.position.z = D / 2;
  hinge.add(lining);
  for (const x of [-0.7, 0.7]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(D / 2 + 0.02, D / 2 + 0.02, 0.16, 32, 1, true, 0, Math.PI), iron);
    band.geometry.rotateZ(Math.PI / 2);
    band.geometry.rotateX(-Math.PI / 2);
    band.position.set(x, 0, D / 2);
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
  const c = brassCompass();
  c.position.set(-0.7, 0.2, 0.2);
  c.scale.setScalar(0.75);
  const m = parchmentMap();
  m.position.set(0.6, -0.1, -0.3);
  m.scale.setScalar(0.8);
  g.add(m, c);
  return g;
}


// The gold you spend (top bar and shop): three minted coins, the front one
// standing, each with a raised rim and a pickaxe stamped in the middle.
function mintedCoin(material) {
  const g = new THREE.Group();
  const r = 0.5;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.12, 48), material);
  const rimTop = new THREE.Mesh(new THREE.TorusGeometry(r - 0.035, 0.035, 10, 48), material);
  rimTop.rotation.x = Math.PI / 2;
  rimTop.position.y = 0.06;
  const rimBot = rimTop.clone();
  rimBot.position.y = -0.06;
  // A five-point star embossed on the face.
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const rr = i % 2 ? 0.12 : 0.27;
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr;
    i ? star.lineTo(x, y) : star.moveTo(x, y);
  }
  const emb = new THREE.Mesh(new THREE.ExtrudeGeometry(star, { depth: 0.03, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 }), material);
  emb.rotation.x = -Math.PI / 2;
  emb.position.y = 0.06;
  g.add(body, rimTop, rimBot, emb);
  return g;
}
export function goldCoins() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffc52e, metalness: 1, roughness: 0.2, emissive: 0x4a2a00, emissiveIntensity: 0.35 });
  const g = new THREE.Group();
  // A short stack lying flat...
  [[0, 0, 0], [0.04, 0.13, 0.2], [-0.03, 0.26, 0.5], [0.02, 0.39, 0.9]].forEach(([x, y, ry]) => {
    const c = mintedCoin(m);
    c.position.set(x - 0.22, y - 0.2, -0.05);
    c.rotation.y = ry;
    g.add(c);
  });
  // ...and one coin leaning against it, face to the player.
  const front = mintedCoin(m);
  front.rotation.set(1.15, 0, -0.25);
  front.position.set(0.3, 0.0, 0.32);
  g.add(front);
  g.rotation.set(0.42, -0.4, 0);
  g.userData.artScale = 1.2;
  return g;
}

// The diamond you spend: a classic side-on brilliant (flat table, pointed base)
// in bright aqua, lit facet by facet so it reads even at 24 px.
export function gemCurrency() {
  const pts = [[0, -1.0], [1, 0.08], [1, 0.16], [0.58, 0.46], [0, 0.46]].map(([x, y]) => new THREE.Vector2(x, y));
  const geo = new THREE.LatheGeometry(pts, 8).toNonIndexed();
  geo.computeVertexNormals();
  // Each facet gets one flat colour from how it faces a light up and to the
  // left: deep blue in shadow, aqua mid-tones, near white where it catches.
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const light = new THREE.Vector3(-0.85, 0.15, 0.5).normalize();
  const deep = new THREE.Color(0x0838a0);
  const mid = new THREE.Color(0x2cc8ff);
  const hi = new THREE.Color(0xe6fbff);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i);
    b.fromBufferAttribute(pos, i + 1);
    c.fromBufferAttribute(pos, i + 2);
    n.subVectors(c, b).cross(new THREE.Vector3().subVectors(a, b)).normalize();
    const centreY = (a.y + b.y + c.y) / 3;
    let d = n.dot(light);
    if (centreY > 0.44) d = 0.45; // the table
    const t = (d + 1) / 2;
    const k = t < 0.55 ? deep.clone().lerp(mid, t / 0.55) : mid.clone().lerp(hi, (t - 0.55) / 0.45);
    for (let j = 0; j < 3; j++) k.toArray(col, (i + j) * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const body = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false }));
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 1), new THREE.LineBasicMaterial({ color: 0xf2feff, transparent: true, opacity: 0.6 }));
  const g = new THREE.Group();
  g.add(body, edges);
  g.rotation.set(0.32, Math.PI / 8, 0);
  g.userData.artScale = 1.15;
  return g;
}

export const BUILDERS = {
  'cur-gold': goldCoins,
  'cur-gem': gemCurrency,
  dynamite: dynamiteBundle,
  gold,
  silver: silverBar,
  fossil,
  ruby: () => stone('ruby'),
  diamond: () => stone('diamond'),
  emerald: () => stone('emerald'),
  sapphire: () => stone('sapphire'),
  garnet: () => stone('garnet'),
  topaz: () => stone('topaz'),
  platinum,
  'ancient-chest': ancientChest,
  'pharaoh-mask': pharaohMask,
  'dragon-egg': dragonEgg,
  'mountain-crown': mountainCrown,
  compass: brassCompass,
  map: parchmentMap,
  heart,
  chest,
  pack: prospectorPack,
  'helmet-classic': () => hardHat('classic'),
  'helmet-ember': () => hardHat('ember'),
  'helmet-cobalt': () => hardHat('cobalt'),
  'helmet-frost': () => hardHat('frost'),
  'helmet-golden': () => hardHat('golden'),
  'helmet-gemstone': () => hardHat('gemstone'),
  'cart-timber': cartPreview('timber'),
  'cart-iron': cartPreview('iron'),
  'cart-copper': cartPreview('copper'),
  'cart-golden': cartPreview('golden'),
  'cart-mythic': cartPreview('mythic'),
};

// Shop styles ------------------------------------------------------------------

export const HELMETS = {
  classic: { color: 0xf2b632, metalness: 0.1, roughness: 0.35 },
  ember: { color: 0xc8402e, metalness: 0.1, roughness: 0.35 },
  cobalt: { color: 0x2f62b8, metalness: 0.15, roughness: 0.3 },
  frost: { color: 0xeef1f4, metalness: 0.05, roughness: 0.3 },
  golden: { color: 0xe8a524, metalness: 1, roughness: 0.2 },
  gemstone: { color: 0x2fd3c0, metalness: 0.7, roughness: 0.12 },
};
export const CARTS = {
  timber: { color: 0x5b3d2a, metalness: 0.2, roughness: 0.75 },
  iron: { color: 0x4a5058, metalness: 0.85, roughness: 0.4 },
  copper: { color: 0xb5653a, metalness: 0.9, roughness: 0.3 },
  golden: { color: 0xe0a32c, metalness: 1, roughness: 0.22 },
  mythic: { color: 0xd8461a, metalness: 1, roughness: 0.18 },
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
  const finish = { ...(CARTS[style] || CARTS.timber) };
  // Real surfaces: planked oak for the timber cart, scuffed and rust-edged
  // plate for the metal ones, instead of one flat colour.
  if (style === 'timber' || !CARTS[style]) {
    const wood = woodTexture();
    if (wood) Object.assign(finish, { map: wood, bumpMap: wood, bumpScale: 1.5, color: 0xc9a27e });
  } else {
    const worn = wornMetalTexture();
    if (worn) Object.assign(finish, { map: worn, roughnessMap: worn, bumpMap: worn, bumpScale: 0.6 });
  }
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
  // Iron angle brackets up the four corners, and a coupling ring at each end.
  const bracketM = new THREE.MeshStandardMaterial({ color: 0x34383d, metalness: 0.8, roughness: 0.45 });
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const a = new THREE.Vector3(sx * 0.552, -0.45, sz * 0.375);
      const b = new THREE.Vector3(sx * 0.742, 0.45, sz * 0.505);
      const len = a.distanceTo(b);
      const br = new THREE.Mesh(new THREE.BoxGeometry(0.07, len, 0.07), bracketM);
      br.position.copy(a).add(b).multiplyScalar(0.5);
      br.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      body.add(br);
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.018, 6, 16), bracketM);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(sx * 0.98, -0.3, 0);
    const plateEnd = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.2), bracketM);
    plateEnd.position.set(sx * 0.9, -0.3, 0);
    body.add(ring, plateEnd);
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
      // A spoked cast wheel: rim, flange, hub and three bars making six spokes.
      const tyre = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.035, 8, 28), iron);
      tyre.scale.z = 1.6;
      const flange = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.022, 6, 28), iron);
      flange.position.z = z > 0 ? -0.04 : 0.04;
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.1, 12), iron);
      hub.rotation.x = Math.PI / 2;
      w.add(tyre, flange, hub);
      for (let k = 0; k < 3; k++) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.03), iron);
        bar.rotation.z = (k * Math.PI) / 3;
        w.add(bar);
      }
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

// A timber frame that holds up the tunnel: two posts, a cap beam, corner
// knee braces and iron straps with bolts.
export function timberFrame(width = 4.4, height = 3.3) {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ map: timberTexture([1, 2]), color: 0xb09080, roughness: 0.85 });
  const beamWood = new THREE.MeshStandardMaterial({ map: timberTexture([1, 2]), color: 0xb09080, roughness: 0.85 });
  beamWood.map.rotation = Math.PI / 2;
  const strap = new THREE.MeshStandardMaterial({ color: 0x2c2a28, metalness: 0.8, roughness: 0.5 });
  const post = (x) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.26, height, 0.26), wood);
    p.position.set(x, height / 2, 0);
    p.rotation.z = -x * 0.012;
    return p;
  };
  const beam = new THREE.Mesh(new THREE.BoxGeometry(width + 0.5, 0.3, 0.3), beamWood);
  beam.position.y = height + 0.1;
  g.add(post(-width / 2), post(width / 2), beam);
  // Knee braces in the top corners.
  for (const s of [-1, 1]) {
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.95, 0.16), beamWood);
    brace.position.set(s * (width / 2 - 0.36), height - 0.33, 0);
    brace.rotation.z = s * 0.78;
    g.add(brace);
    // An iron strap wrapped round the post just under the beam, with a bolt.
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.07, 0.3), strap);
    band.position.set(s * width / 2, height - 0.12, 0);
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 6), strap);
    bolt.rotation.x = Math.PI / 2;
    bolt.position.set(s * width / 2, height - 0.12, 0.16);
    g.add(band, bolt);
  }
  g.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return g;
}

// A miner's lantern: a glass chimney in a wire cage, with a bright flame core,
// a vented top and a carry hoop.
export function lantern() {
  const g = new THREE.Group();
  const frame = mat.darkSteel();
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.11, 0.24, 16), new THREE.MeshStandardMaterial({ color: 0xffd58a, emissive: 0xffa94a, emissiveIntensity: 1.8, transparent: true, opacity: 0.85 }));
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff2c8, toneMapped: false }));
  flame.scale.y = 1.6;
  flame.position.y = -0.02;
  const top = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.12, 16), frame);
  top.position.y = 0.18;
  const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.06, 10), frame);
  vent.position.y = 0.26;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.05, 16), frame);
  base.position.y = -0.14;
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.01, 6, 18, Math.PI), frame);
  hook.position.y = 0.29;
  g.add(glass, flame, top, vent, base, hook);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.28, 4), frame);
    bar.position.set(Math.cos(a) * 0.125, 0.01, Math.sin(a) * 0.125);
    g.add(bar);
  }
  return g;
}
