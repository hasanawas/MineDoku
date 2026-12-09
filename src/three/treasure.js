// Premium treasure pieces for the reward scene: minted coins with a raised rim
// and a stamped star, brilliant-cut gems that refract light, cast gold bars,
// and heaps of coins drawn as instanced meshes so hundreds stay cheap.
import * as THREE from 'three';

const rand = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

// Materials ------------------------------------------------------------------

export const gold = () =>
  new THREE.MeshPhysicalMaterial({ color: 0xffc243, metalness: 1, roughness: 0.2, clearcoat: 0.4, clearcoatRoughness: 0.15, envMapIntensity: 1.6 });
export const darkGold = () => new THREE.MeshStandardMaterial({ color: 0xb5781c, metalness: 1, roughness: 0.32, envMapIntensity: 1.3 });

export const GEMS = {
  diamond: { color: 0xffffff, attenuation: 0xeaf6ff },
  ruby: { color: 0xff3a5c, attenuation: 0xc0102e },
  emerald: { color: 0x3df29a, attenuation: 0x0d8a4c },
  sapphire: { color: 0x5a8bff, attenuation: 0x1a3ad0 },
  amethyst: { color: 0xc49bff, attenuation: 0x7b3fe0 },
};
const gemMats = new Map();
export function gemMat(kind = 'diamond') {
  if (!gemMats.has(kind)) {
    const g = GEMS[kind] || GEMS.diamond;
    gemMats.set(
      kind,
      new THREE.MeshPhysicalMaterial({
        color: g.color,
        metalness: 0,
        roughness: 0,
        transmission: 1,
        thickness: 0.6,
        ior: 2.2,
        dispersion: kind === 'diamond' ? 4 : 1.5,
        attenuationColor: g.attenuation,
        attenuationDistance: kind === 'diamond' ? 4 : 0.5,
        specularIntensity: 1,
        clearcoat: 1,
        clearcoatRoughness: 0,
        envMapIntensity: 2.4,
        flatShading: true,
      }),
    );
  }
  return gemMats.get(kind);
}

// Coin -------------------------------------------------------------------------

// One geometry for the coin body: a reeded edge, a raised rim and a sunken field.
let coinGeo = null;
export function coinGeometry() {
  if (coinGeo) return coinGeo;
  const R = 0.2;
  const T = 0.042;
  const pts = [
    [0.0001, T * 0.32],
    [R * 0.78, T * 0.32],
    [R * 0.84, T * 0.5],
    [R * 0.97, T * 0.5],
    [R, T * 0.38],
    [R, -T * 0.38],
    [R * 0.97, -T * 0.5],
    [R * 0.84, -T * 0.5],
    [R * 0.78, -T * 0.32],
    [0.0001, -T * 0.32],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const lathe = new THREE.LatheGeometry(pts, 48);
  // Reeding: tiny ridges round the edge.
  const p = lathe.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const r = Math.hypot(x, z);
    if (r > R * 0.99) {
      const a = Math.atan2(z, x);
      const k = 1 + Math.sin(a * 48) * 0.012;
      p.setX(i, x * k);
      p.setZ(i, z * k);
    }
  }
  lathe.computeVertexNormals();
  // The stamped five-point star on both faces.
  const star = new THREE.Shape();
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 + Math.PI / 2;
    const r = k % 2 ? R * 0.27 : R * 0.6;
    const v = [Math.cos(a) * r, Math.sin(a) * r];
    k ? star.lineTo(...v) : star.moveTo(...v);
  }
  const relief = new THREE.ExtrudeGeometry(star, { depth: T * 0.12, bevelEnabled: true, bevelThickness: T * 0.1, bevelSize: R * 0.025, bevelSegments: 2 });
  relief.rotateX(-Math.PI / 2);
  const top = relief.clone().translate(0, T * 0.32, 0);
  const bottom = relief.clone().rotateX(Math.PI).translate(0, -T * 0.32, 0);
  coinGeo = merge([lathe.toNonIndexed(), top.toNonIndexed(), bottom.toNonIndexed()]);
  return coinGeo;
}

function merge(list) {
  const pos = [];
  const nor = [];
  for (const g of list) {
    pos.push(...g.attributes.position.array);
    nor.push(...g.attributes.normal.array);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return out;
}

export function coin(material = gold()) {
  const m = new THREE.Mesh(coinGeometry(), material);
  m.castShadow = m.receiveShadow = true;
  return m;
}

// A heap of coins as one instanced mesh. `shape(r, a)` gives the heap height.
export function coinHeap({ count = 400, rx = 1, rz = 0.6, height = 0.6, y = 0, seed = 3, material = gold(), lean = 0.9 } = {}) {
  const r = rand(seed);
  const mesh = new THREE.InstancedMesh(coinGeometry(), material, count);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const s = new THREE.Vector3(1, 1, 1);
  const v = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const t = i / count;
    // Fill from the outside in, so the top of the heap is the last layer.
    const rr = Math.sqrt(r()) * (1 - t * 0.55);
    const a = r() * Math.PI * 2;
    const x = Math.cos(a) * rr * rx;
    const z = Math.sin(a) * rr * rz;
    const h = height * Math.pow(Math.max(0, 1 - rr * rr), 0.8);
    v.set(x, y + h * (0.55 + t * 0.45) + r() * 0.02, z);
    e.set((r() - 0.5) * lean, r() * 6.28, (r() - 0.5) * lean);
    q.setFromEuler(e);
    m.compose(v, q, s);
    mesh.setMatrixAt(i, m);
  }
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

// Coins scattered on the floor, some on their edge.
export function coinScatter({ count = 24, inner = 1.2, outer = 2.2, arc = [-0.3, Math.PI + 0.3], squash = 0.55, z = 0, seed = 9, material = gold() } = {}) {
  const r = rand(seed);
  const mesh = new THREE.InstancedMesh(coinGeometry(), material, count);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < count; i++) {
    const a = arc[0] + r() * (arc[1] - arc[0]);
    const d = inner + Math.pow(r(), 1.6) * (outer - inner);
    const edge = i % 6 === 0;
    q.setFromEuler(new THREE.Euler(edge ? Math.PI / 2.3 : (r() - 0.5) * 0.12, r() * 6.28, edge ? 0 : (r() - 0.5) * 0.12));
    m.compose(new THREE.Vector3(Math.cos(a) * d, edge ? 0.19 : 0.022, Math.sin(a) * d * squash + z), q, s);
    mesh.setMatrixAt(i, m);
  }
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

// Gems -------------------------------------------------------------------------

// A round brilliant: octagonal table, star and kite facets on the crown,
// a thin girdle and a pointed pavilion. Built facet by facet so it catches light.
let brilliantGeo = null;
export function brilliantGeometry() {
  if (brilliantGeo) return brilliantGeo;
  const N = 8;
  const tableR = 0.53;
  const crownH = 0.34;
  const girdleR = 1;
  const girdleH = 0.035;
  const pavD = 0.86;
  const tris = [];
  const ring = (r, y, off = 0) => Array.from({ length: N }, (_, k) => {
    const a = ((k + off) / N) * Math.PI * 2;
    return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
  });
  const table = ring(tableR, crownH);
  const mid = ring(0.8, crownH * 0.45, 0.5);
  const gTop = ring(girdleR, girdleH);
  const gTopH = ring(girdleR, girdleH, 0.5);
  const gBot = ring(girdleR, -girdleH);
  const gBotH = ring(girdleR, -girdleH, 0.5);
  const pMid = ring(0.42, -pavD * 0.58, 0.5);
  const top = new THREE.Vector3(0, crownH, 0);
  const cul = new THREE.Vector3(0, -pavD, 0);
  const T = (a, b, c) => tris.push(a, b, c);
  for (let k = 0; k < N; k++) {
    const n = (k + 1) % N;
    T(top, table[n], table[k]); // table
    T(table[k], table[n], mid[k]); // star facet
    T(table[k], mid[k], gTop[k]); // kite halves
    T(mid[k], table[n], gTop[n]);
    T(mid[k], gTopH[k], gTop[k]); // upper girdle facets
    T(mid[k], gTop[n], gTopH[k]);
    T(gTop[k], gTopH[k], gBotH[k]); // girdle
    T(gTop[k], gBotH[k], gBot[k]);
    T(gTopH[k], gTop[n], gBot[n]);
    T(gTopH[k], gBot[n], gBotH[k]);
    T(gBot[k], gBotH[k], pMid[k]); // lower girdle facets
    T(gBotH[k], gBot[n], pMid[k]);
    T(gBot[k], pMid[k], cul); // pavilion mains
    T(pMid[k], gBot[n], cul);
  }
  const g = new THREE.BufferGeometry().setFromPoints(tris);
  g.computeVertexNormals();
  brilliantGeo = g;
  return g;
}

// An emerald cut: a stepped, rectangular stone.
let emeraldGeo = null;
export function emeraldCutGeometry() {
  if (emeraldGeo) return emeraldGeo;
  const prof = [
    [0.0001, 0.3],
    [0.55, 0.3],
    [0.8, 0.2],
    [0.95, 0.06],
    [0.95, -0.04],
    [0.7, -0.32],
    [0.35, -0.55],
    [0.0001, -0.62],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.LatheGeometry(prof, 4, Math.PI / 4);
  g.scale(1.25, 1, 0.85);
  emeraldGeo = g.toNonIndexed();
  emeraldGeo.computeVertexNormals();
  return emeraldGeo;
}

export function gem(kind = 'diamond', size = 0.3) {
  const geo = kind === 'emerald' ? emeraldCutGeometry() : brilliantGeometry();
  const m = new THREE.Mesh(geo, gemMat(kind));
  m.scale.setScalar(size);
  m.castShadow = true;
  return m;
}

// Gold bar ---------------------------------------------------------------------

let barGeo = null;
export function barGeometry() {
  if (barGeo) return barGeo;
  const s = new THREE.Shape();
  s.moveTo(-0.5, 0);
  s.lineTo(0.5, 0);
  s.lineTo(0.4, 0.32);
  s.lineTo(-0.4, 0.32);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.36, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3, curveSegments: 2 });
  g.translate(0, 0, -0.18);
  g.scale(1, 1, 1);
  // Taper the ends too, like a cast ingot.
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    p.setZ(i, p.getZ(i) * (1 - y * 0.35));
  }
  g.computeVertexNormals();
  barGeo = g;
  return g;
}
export function bar(material = gold()) {
  const m = new THREE.Mesh(barGeometry(), material);
  m.castShadow = m.receiveShadow = true;
  return m;
}

// Glints: little four-point star flashes that twinkle on the treasure.
let glintTex = null;
function glintTexture() {
  if (glintTex) return glintTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.15, 'rgba(255,240,200,0.8)');
  g.addColorStop(1, 'rgba(255,200,120,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  x.fillStyle = 'rgba(255,255,255,0.95)';
  x.beginPath();
  x.moveTo(32, 0);
  x.quadraticCurveTo(34, 30, 64, 32);
  x.quadraticCurveTo(34, 34, 32, 64);
  x.quadraticCurveTo(30, 34, 0, 32);
  x.quadraticCurveTo(30, 30, 32, 0);
  x.fill();
  glintTex = new THREE.CanvasTexture(c);
  glintTex.colorSpace = THREE.SRGBColorSpace;
  return glintTex;
}
export function glints(points, { size = 0.35, seed = 5 } = {}) {
  const r = rand(seed);
  const group = new THREE.Group();
  const list = points.map((p) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glintTexture(), color: 0xfff2d0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.position.copy(p);
    s.userData = { phase: r() * 10, speed: 0.6 + r() * 0.9, size: size * (0.6 + r() * 0.7) };
    group.add(s);
    return s;
  });
  group.userData.update = (t) => {
    for (const s of list) {
      const k = Math.max(0, Math.sin(t * s.userData.speed * 2 + s.userData.phase));
      const f = Math.pow(k, 6);
      s.scale.setScalar(s.userData.size * f + 0.0001);
      s.material.rotation = t * 0.6 + s.userData.phase;
    }
  };
  return group;
}

// A soft warm glow sprite (fake bloom) behind bright treasure.
export function glow(color = 0xffb84d, size = 3, opacity = 0.5) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.setScalar(size);
  return s;
}

// A premium chest: rounded planks of dark polished wood, gold-trimmed edges
// and straps, a domed lid and a velvet lining. The lid hinge is userData.lid.
export function royalChest({ wood: woodMap = null, woodRough = null, scratches = null } = {}) {
  const g = new THREE.Group();
  const W = 2.3;
  const H = 1.05;
  const D = 1.45;
  // Old oiled oak, aged brass-gold fittings with scratches, and a deep velvet
  // lining (with maps where given; plain colours otherwise).
  const wood = woodRough
    ? new THREE.MeshPhysicalMaterial({ color: 0xc09070, map: woodMap, roughness: 0.78, roughnessMap: woodRough, clearcoat: 0.18, clearcoatRoughness: 0.6 })
    : new THREE.MeshPhysicalMaterial({ color: woodMap ? 0x8a5636 : 0x5a3018, map: woodMap, roughness: 0.5, clearcoat: 0.5, clearcoatRoughness: 0.35 });
  const trim = scratches
    ? new THREE.MeshPhysicalMaterial({ color: 0xf2b84e, metalness: 1, roughness: 0.62, roughnessMap: scratches, clearcoat: 0.15, clearcoatRoughness: 0.5, envMapIntensity: 1.4 })
    : gold();
  const velvet = new THREE.MeshPhysicalMaterial({ color: scratches ? 0x3e0612 : 0x7a0f22, roughness: 1, sheen: 1, sheenColor: scratches ? 0xb83a52 : 0xff5a7a, sheenRoughness: 0.45 });
  const rb = (w, h, d, r = 0.03) => {
    const geo = new THREE.BoxGeometry(w, h, d, 2, 2, 2);
    // Round the edges a little by pulling corners in.
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const ex = Math.abs(Math.abs(x) - w / 2) < 1e-4, ey = Math.abs(Math.abs(y) - h / 2) < 1e-4, ez = Math.abs(Math.abs(z) - d / 2) < 1e-4;
      if (ex + ey + ez >= 2) p.setXYZ(i, x - Math.sign(x) * r * (ex ? 1 : 0), y - Math.sign(y) * r * (ey ? 1 : 0), z - Math.sign(z) * r * (ez ? 1 : 0));
    }
    geo.computeVertexNormals();
    return geo;
  };
  // Planks: four horizontal boards on each long side, separate so the seams show.
  const planks = 4;
  for (let k = 0; k < planks; k++) {
    const h = H / planks;
    const front = new THREE.Mesh(rb(W - 0.08, h - 0.018, D - 0.02, 0.02), wood);
    front.position.y = h * k + h / 2;
    g.add(front);
  }
  // Gold trim: base skirt, top rim, vertical corners and two straps.
  const add = (geo, x, y, z, m = trim) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    g.add(mesh);
    return mesh;
  };
  add(rb(W + 0.06, 0.1, D + 0.06), 0, 0.05, 0);
  add(rb(W + 0.06, 0.08, D + 0.06), 0, H - 0.04, 0);
  for (const x of [-1, 1]) for (const z of [-1, 1]) add(rb(0.12, H, 0.12, 0.02), (x * (W + 0.02)) / 2, H / 2, (z * (D + 0.02)) / 2);
  for (const x of [-0.62, 0.62]) add(rb(0.16, H, D + 0.05, 0.02), x, H / 2, 0);
  // Studs along the straps.
  const stud = new THREE.SphereGeometry(0.03, 12, 8);
  for (const x of [-0.62, 0.62]) for (const y of [0.22, 0.52, 0.82]) add(stud, x, y, D / 2 + 0.035);
  // Lock: a shield-shaped plate with a keyhole.
  const shield = new THREE.Shape();
  shield.moveTo(-0.2, 0.2);
  shield.lineTo(0.2, 0.2);
  shield.lineTo(0.2, -0.05);
  shield.quadraticCurveTo(0.18, -0.2, 0, -0.28);
  shield.quadraticCurveTo(-0.18, -0.2, -0.2, -0.05);
  shield.closePath();
  const lockGeo = new THREE.ExtrudeGeometry(shield, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 });
  add(lockGeo, 0, H - 0.24, D / 2 + 0.01);
  const hole = add(new THREE.CylinderGeometry(0.03, 0.03, 0.04, 16), 0, H - 0.22, D / 2 + 0.07, new THREE.MeshStandardMaterial({ color: 0x120a05 }));
  hole.rotation.x = Math.PI / 2;
  // Velvet floor just under the treasure.
  add(new THREE.BoxGeometry(W - 0.2, 0.02, D - 0.2), 0, H - 0.06, 0, velvet);

  // Domed lid hinged at the back.
  const hinge = new THREE.Group();
  hinge.position.set(0, H, -D / 2);
  const lidShell = new THREE.CylinderGeometry(D / 2, D / 2, W - 0.06, 40, 1, false, 0, Math.PI);
  lidShell.rotateZ(Math.PI / 2);
  const lid = new THREE.Mesh(lidShell, wood);
  lid.position.z = D / 2;
  hinge.add(lid);
  const lining = new THREE.Mesh(new THREE.CylinderGeometry(D / 2 - 0.04, D / 2 - 0.04, W - 0.14, 32, 1, true, 0, Math.PI), velvet.clone());
  lining.material.side = THREE.DoubleSide;
  lining.geometry.rotateZ(Math.PI / 2);
  lining.position.z = D / 2;
  hinge.add(lining);
  for (const x of [-(W / 2) + 0.03, -0.62, 0.62, W / 2 - 0.03]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(D / 2 + 0.01, 0.045, 10, 40, Math.PI), trim);
    band.rotation.set(0, Math.PI / 2, 0);
    band.position.set(x, 0, D / 2);
    hinge.add(band);
  }
  g.add(hinge);
  g.userData.lid = hinge;
  g.userData.size = { W, H, D };
  g.traverse((o) => {
    if (o.isMesh) o.castShadow = o.receiveShadow = true;
  });
  return g;
}

// A golden goblet with a gem set in the cup.
export function goblet(material = gold()) {
  const pts = [
    [0.0001, 0], [0.3, 0], [0.3, 0.04], [0.08, 0.1], [0.05, 0.4], [0.09, 0.48], [0.05, 0.54],
    [0.1, 0.6], [0.28, 0.72], [0.34, 0.95], [0.32, 0.96], [0.26, 0.74], [0.0001, 0.64],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.Group();
  const cup = new THREE.Mesh(new THREE.LatheGeometry(pts, 48), material);
  cup.material.side = THREE.DoubleSide;
  cup.castShadow = true;
  g.add(cup);
  const stone = gem('ruby', 0.08);
  stone.rotation.x = Math.PI / 2;
  stone.position.set(0, 0.8, 0.3);
  g.add(stone);
  return g;
}
