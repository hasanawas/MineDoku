// Art upgrade (Hasan 2026-12-15: "the whole game", soft natural look like the
// new canary): the shop helmets, dynamite, compass, treasure map and heart,
// rebuilt with worn paint, paper, brass and parchment instead of flat plastic.
// models.js swaps these in for its older builders.
import * as THREE from 'three';

let seed = 11;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}
function tex(c, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// ---------- Worn paint: the colour with chips and scratches showing metal ----------
const paintCache = new Map();
function wornPaint(hex, { chips = 70, metal = false } = {}) {
  const key = `${hex}${chips}${metal}`;
  if (paintCache.has(key)) return paintCache.get(key);
  seed = 5 + chips;
  const S = 512;
  const [c, x] = canvas(S);
  const col = new THREE.Color(hex);
  x.fillStyle = `#${col.getHexString()}`;
  x.fillRect(0, 0, S, S);
  // soft mottling in the paint
  for (let i = 0; i < 260; i++) {
    const r = 8 + rnd() * 40;
    const gx = rnd() * S, gy = rnd() * S;
    const g = x.createRadialGradient(gx, gy, 0, gx, gy, r);
    const v = rnd() < 0.5 ? '255,255,255' : '0,0,0';
    g.addColorStop(0, `rgba(${v},${0.04 + rnd() * 0.05})`);
    g.addColorStop(1, `rgba(${v},0)`);
    x.fillStyle = g;
    x.fillRect(gx - r, gy - r, r * 2, r * 2);
  }
  if (!metal) {
    // chipped paint shows bare steel
    for (let i = 0; i < chips; i++) {
      const gx = rnd() * S, gy = rnd() * S, r = 2 + rnd() * 7;
      x.fillStyle = `rgba(${150 + rnd() * 40},${150 + rnd() * 40},${155 + rnd() * 40},0.9)`;
      x.beginPath();
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * Math.PI * 2;
        const rr = r * (0.5 + rnd() * 0.8);
        k ? x.lineTo(gx + Math.cos(a) * rr, gy + Math.sin(a) * rr) : x.moveTo(gx + Math.cos(a) * rr, gy + Math.sin(a) * rr);
      }
      x.fill();
    }
  }
  // scratches
  for (let i = 0; i < 160; i++) {
    x.strokeStyle = `rgba(255,255,255,${0.08 + rnd() * 0.22})`;
    x.lineWidth = 0.5 + rnd() * 1.2;
    const sx = rnd() * S, sy = rnd() * S, a = rnd() * Math.PI, l = 8 + rnd() * 40;
    x.beginPath();
    x.moveTo(sx, sy);
    x.quadraticCurveTo(sx + Math.cos(a) * l * 0.5 + rnd() * 6, sy + Math.sin(a) * l * 0.5, sx + Math.cos(a) * l, sy + Math.sin(a) * l);
    x.stroke();
  }
  // grime in the lower band (towards the brim)
  const gr = x.createLinearGradient(0, 0, 0, S);
  gr.addColorStop(0, 'rgba(40,28,18,0.3)');
  gr.addColorStop(0.2, 'rgba(40,28,18,0)');
  gr.addColorStop(0.8, 'rgba(40,28,18,0)');
  gr.addColorStop(1, 'rgba(40,28,18,0.35)');
  x.fillStyle = gr;
  x.fillRect(0, 0, S, S);
  const t = tex(c);
  paintCache.set(key, t);
  return t;
}

// ---------- Hard hat ----------
export const HELMET_LOOKS = {
  classic: { color: 0xf2b632 },
  ember: { color: 0xc8402e },
  cobalt: { color: 0x2f62b8 },
  frost: { color: 0xeef1f4 },
  golden: { color: 0xf0b030, metal: true },
  gemstone: { color: 0x22c7b4, metal: true, gem: true },
};

export function hardHat(style = 'classic') {
  const look = HELMET_LOOKS[style] || HELMET_LOOKS.classic;
  const g = new THREE.Group();
  const shellM = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: wornPaint(look.color, { metal: look.metal }),
    roughness: look.metal ? 0.22 : 0.42,
    metalness: look.metal ? 1 : 0.05,
    clearcoat: look.metal ? 0.6 : 0.35,
    clearcoatRoughness: 0.3,
    envMapIntensity: look.metal ? 1.5 : 1,
    side: THREE.DoubleSide,
  });
  // Shell: a lathed dome with a rolled edge and a peak at the front.
  const prof = [
    [0.0, 0.98], [0.28, 0.95], [0.52, 0.84], [0.7, 0.64], [0.79, 0.38], [0.82, 0.14], [0.84, 0.06],
    [0.92, 0.04], [0.96, 0.01], [0.965, -0.03], [0.9, -0.035], [0.8, 0.0],
  ].reverse().map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(prof, 96);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i);
    const rr = Math.hypot(X, Z);
    // longer peak in front, a slight drop at the back
    const front = Math.max(0, Z / Math.max(rr, 1e-3));
    const brim = Y < 0.08 && rr > 0.86 ? 1 : 0;
    const k = 1 + brim * front * front * 0.2;
    p.setX(i, X * (1 + brim * 0.02));
    p.setZ(i, Z * 1.1 * k);
    p.setY(i, Y * 1.12 - brim * front * 0.03);
  }
  geo.computeVertexNormals();
  const shell = new THREE.Mesh(geo, shellM);
  g.add(shell);
  // Centre ridge and two side ribs.
  const ribM = shellM;
  const ridge = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.06, 12, 64, Math.PI * 0.9), ribM);
  ridge.rotation.set(0, Math.PI / 2, 0);
  ridge.rotation.z = 0;
  ridge.position.y = 0.02;
  ridge.scale.set(1, 1.02, 1.1);
  ridge.rotateZ(Math.PI * 0.05);
  g.add(ridge);
  for (const s of [-1, 1]) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.03, 8, 48, Math.PI * 0.7), ribM);
    rib.rotation.set(0, Math.PI / 2, 0);
    rib.position.set(0.3 * s, 0.0, 0);
    rib.scale.set(1, 0.98, 1.08);
    rib.rotateZ(Math.PI * 0.15);
    g.add(rib);
  }
  // Leather sweatband just inside the rim.
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.045, 10, 64), new THREE.MeshStandardMaterial({ color: 0x3b2416, roughness: 0.7 }));
  band.rotation.x = Math.PI / 2;
  band.scale.set(1, 1.1, 1);
  band.position.y = 0.02;
  g.add(band);
  // Lamp: steel bracket, housing, brass bezel and a warm glass lens.
  const steel = new THREE.MeshStandardMaterial({ color: 0x5a6068, metalness: 0.85, roughness: 0.42 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9953f, metalness: 1, roughness: 0.3 });
  const lamp = new THREE.Group();
  lamp.position.set(0, 0.56, 0.86);
  lamp.rotation.x = -0.4;
  lamp.scale.setScalar(1.45);
  const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.32, 0.08), steel);
  bracket.position.z = -0.06;
  const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.24, 32), steel);
  housing.rotation.x = Math.PI / 2;
  housing.position.z = 0.1;
  const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.035, 12, 32), brass);
  bezel.position.z = 0.22;
  const lens = new THREE.Mesh(
    new THREE.SphereGeometry(0.17, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2.6),
    new THREE.MeshPhysicalMaterial({ color: 0xfff1c2, emissive: 0xffd27a, emissiveIntensity: 1.6, roughness: 0.05, clearcoat: 1 })
  );
  lens.rotation.x = Math.PI / 2;
  lens.position.z = 0.2;
  lamp.add(bracket, housing, bezel, lens);
  g.add(lamp);
  // The lamp cord runs over the side to the back.
  const cord = new THREE.Mesh(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.12, 0.42, 0.8), new THREE.Vector3(0.55, 0.3, 0.6), new THREE.Vector3(0.82, 0.12, 0.0), new THREE.Vector3(0.7, 0.02, -0.7),
    ]), 40, 0.028, 8),
    new THREE.MeshStandardMaterial({ color: 0x1d1b1a, roughness: 0.55 })
  );
  g.add(cord);
  if (look.gem) {
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), new THREE.MeshPhysicalMaterial({ color: 0x7af7e8, roughness: 0.03, metalness: 0.3, clearcoat: 1, emissive: 0x0b6e66, emissiveIntensity: 0.5, flatShading: true }));
    gem.scale.set(1, 1.3, 0.6);
    gem.position.set(0, 0.82, 0.42);
    gem.rotation.x = -0.6;
    g.add(gem);
  }
  g.rotation.set(0.38, -0.22, 0);
  return g;
}

// ---------- Dynamite ----------
function stickPaper() {
  seed = 3;
  const [c, x] = canvas(256, 512);
  x.fillStyle = '#b8302a';
  x.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 1400; i++) {
    x.fillStyle = `rgba(${rnd() < 0.5 ? '255,220,200' : '60,10,10'},${rnd() * 0.08})`;
    x.fillRect(rnd() * 256, rnd() * 512, 1 + rnd() * 2, 4 + rnd() * 14);
  }
  // cream printed band with stripes
  x.fillStyle = '#e9dcc0';
  x.fillRect(0, 196, 256, 120);
  x.fillStyle = '#2a1a14';
  x.fillRect(0, 204, 256, 8);
  x.fillRect(0, 300, 256, 8);
  x.font = 'bold 60px Georgia, serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(32 + i * 64, 258, 9, 0, Math.PI * 2); x.fill(); }
  // creases and wear
  for (let i = 0; i < 26; i++) {
    x.strokeStyle = `rgba(255,255,255,${0.05 + rnd() * 0.1})`;
    x.lineWidth = 1;
    const y = rnd() * 512;
    x.beginPath();
    x.moveTo(0, y);
    x.lineTo(256, y + (rnd() - 0.5) * 20);
    x.stroke();
  }
  return tex(c);
}
function rope(points, radius, color) {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, 160, radius, 10);
  const p = geo.attributes.position;
  const n = geo.attributes.normal;
  // a twisted cord: bumps that spiral along the tube
  for (let i = 0; i < p.count; i++) {
    const seg = Math.floor(i / 11);
    const k = i % 11;
    const w = 1 + 0.22 * Math.sin(seg * 1.6 + (k / 10) * Math.PI * 4);
    p.setXYZ(i, p.getX(i) + n.getX(i) * radius * (w - 1), p.getY(i) + n.getY(i) * radius * (w - 1), p.getZ(i) + n.getZ(i) * radius * (w - 1));
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.95 }));
}
export function dynamiteBundle() {
  const g = new THREE.Group();
  const paper = new THREE.MeshStandardMaterial({ map: stickPaper(), roughness: 0.82 });
  const end = new THREE.MeshStandardMaterial({ color: 0xd9c9a8, roughness: 0.9 });
  const spots = [[-0.44, 0.05], [0, -0.12], [0.44, 0.05], [-0.22, 0.32], [0.22, 0.32]];
  spots.forEach(([sx, sz], k) => {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.5, 36, 1, true), paper);
    s.position.set(sx, 0, sz);
    s.rotation.y = k * 1.3;
    // crimped paper ends, folded in a little
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.22, 0.06, 36), end);
    top.position.set(sx, 0.78, sz);
    const bot = top.clone();
    bot.rotation.x = Math.PI;
    bot.position.y = -0.78;
    g.add(s, top, bot);
  });
  // Two loops of twine hold the bundle.
  for (const y of [0.35, -0.35]) {
    const pts = [];
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * 0.71, y + Math.sin(a * 3) * 0.01, Math.sin(a) * 0.54 + 0.1));
    }
    g.add(rope(pts, 0.035, 0xb89a68));
  }
  // A braided fuse with a glowing tip.
  g.add(rope([new THREE.Vector3(0, 0.8, -0.12), new THREE.Vector3(0.05, 1.05, -0.05), new THREE.Vector3(0.32, 1.22, 0.05), new THREE.Vector3(0.52, 1.12, 0.1)], 0.035, 0x5b5048));
  const spark = new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 12), new THREE.MeshStandardMaterial({ color: 0xfff1b8, emissive: 0xffb340, emissiveIntensity: 5 }));
  spark.position.set(0.54, 1.12, 0.1);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffa230, transparent: true, opacity: 0.35, depthWrite: false }));
  halo.position.copy(spark.position);
  g.add(spark, halo);
  g.rotation.set(0.25, 0, -0.18);
  g.userData.spark = spark;
  return g;
}

// ---------- Compass ----------
function compassFace() {
  const S = 512;
  const [c, x] = canvas(S);
  const m = S / 2;
  const bg = x.createRadialGradient(m, m, 20, m, m, m);
  bg.addColorStop(0, '#f6eddb');
  bg.addColorStop(0.85, '#e7d6b4');
  bg.addColorStop(1, '#c7ad7f');
  x.fillStyle = bg;
  x.fillRect(0, 0, S, S);
  seed = 21;
  for (let i = 0; i < 500; i++) {
    x.fillStyle = `rgba(110,80,40,${rnd() * 0.05})`;
    x.fillRect(rnd() * S, rnd() * S, 2, 2);
  }
  x.translate(m, m);
  // degree ticks
  x.strokeStyle = '#4a3a28';
  for (let d = 0; d < 360; d += 5) {
    const a = (d * Math.PI) / 180;
    const long = d % 45 === 0;
    x.lineWidth = long ? 3 : 1.2;
    x.beginPath();
    x.moveTo(Math.sin(a) * 236, -Math.cos(a) * 236);
    x.lineTo(Math.sin(a) * (long ? 206 : 222), -Math.cos(a) * (long ? 206 : 222));
    x.stroke();
  }
  x.lineWidth = 2;
  x.beginPath();
  x.arc(0, 0, 200, 0, Math.PI * 2);
  x.stroke();
  // a sixteen-point rose
  const point = (a, len, w, fill) => {
    x.save();
    x.rotate(a);
    x.fillStyle = fill;
    x.beginPath();
    x.moveTo(0, -len);
    x.lineTo(w, 0);
    x.lineTo(0, 0);
    x.closePath();
    x.fill();
    x.fillStyle = 'rgba(0,0,0,0.25)';
    x.beginPath();
    x.moveTo(0, -len);
    x.lineTo(-w, 0);
    x.lineTo(0, 0);
    x.closePath();
    x.fill();
    x.restore();
  };
  for (let k = 0; k < 16; k++) point((k * Math.PI) / 8 + Math.PI / 16, 90, 12, '#8c7350');
  for (let k = 0; k < 8; k++) point((k * Math.PI) / 4 + Math.PI / 8, 130, 18, '#6d5536');
  for (let k = 0; k < 4; k++) point((k * Math.PI) / 2 + Math.PI / 4, 150, 22, '#3f3123');
  for (let k = 0; k < 4; k++) point((k * Math.PI) / 2, 190, 26, k === 0 ? '#a8231c' : '#2e2419');
  x.font = 'bold 44px Georgia, serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillStyle = '#2e2419';
  [['N', 0], ['E', 90], ['S', 180], ['W', 270]].forEach(([l, d]) => {
    const a = (d * Math.PI) / 180;
    x.fillStyle = l === 'N' ? '#a8231c' : '#2e2419';
    x.fillText(l, Math.sin(a) * 178, -Math.cos(a) * 178);
  });
  return tex(c);
}
function agedBrass() {
  seed = 33;
  const [c, x] = canvas(256);
  x.fillStyle = '#d0a558';
  x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) {
    const r = 6 + rnd() * 30, gx = rnd() * 256, gy = rnd() * 256;
    const gr = x.createRadialGradient(gx, gy, 0, gx, gy, r);
    gr.addColorStop(0, `rgba(${rnd() < 0.3 ? '60,90,60' : '80,50,20'},${0.12 + rnd() * 0.2})`);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gr;
    x.fillRect(gx - r, gy - r, r * 2, r * 2);
  }
  for (let i = 0; i < 200; i++) {
    x.strokeStyle = `rgba(255,240,200,${0.1 + rnd() * 0.25})`;
    x.lineWidth = 0.6;
    const sx = rnd() * 256, sy = rnd() * 256, a = rnd() * Math.PI;
    x.beginPath();
    x.moveTo(sx, sy);
    x.lineTo(sx + Math.cos(a) * 18, sy + Math.sin(a) * 18);
    x.stroke();
  }
  return tex(c);
}
export function brassCompass() {
  const g = new THREE.Group();
  const brass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: agedBrass(), metalness: 1, roughness: 0.3, clearcoat: 0.3 });
  const caseMesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.96, 0.3, 64), brass);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.075, 16, 64), brass);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.16;
  const knurl = new THREE.Mesh(new THREE.CylinderGeometry(1.01, 1.01, 0.08, 96, 1, true), brass);
  knurl.position.y = -0.04;
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.88, 64), new THREE.MeshStandardMaterial({ map: compassFace(), roughness: 0.7 }));
  face.rotation.x = -Math.PI / 2;
  face.position.y = 0.155;
  const needleShape = () => {
    const s = new THREE.Shape();
    s.moveTo(0, 0.68);
    s.lineTo(0.07, 0);
    s.lineTo(0, -0.68);
    s.lineTo(-0.07, 0);
    s.closePath();
    return s;
  };
  const ngeo = new THREE.ExtrudeGeometry(needleShape(), { depth: 0.02, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 });
  // red north half, blued-steel south half, via vertex colours
  const np = ngeo.attributes.position;
  const nc = new Float32Array(np.count * 3);
  for (let i = 0; i < np.count; i++) new THREE.Color(np.getY(i) > 0 ? 0xb3261e : 0x2c3540).toArray(nc, i * 3);
  ngeo.setAttribute('color', new THREE.BufferAttribute(nc, 3));
  const needle = new THREE.Mesh(ngeo, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.6, roughness: 0.3 }));
  needle.rotation.set(-Math.PI / 2, 0, 0.6);
  needle.position.y = 0.2;
  const pin = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 10), brass);
  pin.position.y = 0.22;
  const glass = new THREE.Mesh(
    new THREE.SphereGeometry(1.4, 48, 12, 0, Math.PI * 2, 0, 0.62),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0, transparent: true, opacity: 0.1, clearcoat: 1, clearcoatRoughness: 0, depthWrite: false })
  );
  glass.position.y = -1.0;
  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.055, 12, 32), brass);
  bow.position.set(0, 0, -1.15);
  bow.rotation.x = Math.PI / 2;
  const crownKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.16, 24), brass);
  crownKnob.rotation.x = Math.PI / 2;
  crownKnob.position.set(0, 0, -1.02);
  g.add(caseMesh, rim, knurl, face, needle, pin, glass, bow, crownKnob);
  g.rotation.x = 0.62;
  return g;
}

// ---------- Treasure map ----------
function parchment() {
  const W = 768, H = 576;
  const [c, x] = canvas(W, H);
  seed = 44;
  x.fillStyle = '#e6d2a4';
  x.fillRect(0, 0, W, H);
  for (let i = 0; i < 120; i++) {
    const r = 20 + rnd() * 90, gx = rnd() * W, gy = rnd() * H;
    const gr = x.createRadialGradient(gx, gy, 0, gx, gy, r);
    gr.addColorStop(0, `rgba(${rnd() < 0.5 ? '150,105,50' : '255,245,220'},${0.05 + rnd() * 0.08})`);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gr;
    x.fillRect(gx - r, gy - r, r * 2, r * 2);
  }
  for (let i = 0; i < 3000; i++) {
    x.fillStyle = `rgba(110,75,35,${rnd() * 0.06})`;
    x.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 3, 1);
  }
  // burnt, darker edges
  const v = x.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.62);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(70,40,15,0.65)');
  x.fillStyle = v;
  x.fillRect(0, 0, W, H);
  const ink = 'rgba(70,45,22,0.85)';
  x.strokeStyle = ink;
  x.lineWidth = 3;
  // a coastline
  x.beginPath();
  x.moveTo(40, 420);
  for (let i = 0; i <= 20; i++) x.lineTo(40 + i * 34, 420 + Math.sin(i * 1.3) * 26 - i * 6 + (rnd() - 0.5) * 14);
  x.stroke();
  // mountains
  for (let k = 0; k < 7; k++) {
    const mx = 90 + k * 70 + rnd() * 20, my = 190 + (k % 2) * 30;
    x.beginPath();
    x.moveTo(mx - 30, my + 30);
    x.lineTo(mx, my - 24);
    x.lineTo(mx + 30, my + 30);
    x.stroke();
    x.beginPath();
    x.moveTo(mx, my - 24);
    x.lineTo(mx + 8, my + 30);
    x.stroke();
  }
  // trees
  x.fillStyle = 'rgba(70,45,22,0.7)';
  for (let k = 0; k < 14; k++) {
    const tx = 120 + rnd() * 460, ty = 300 + rnd() * 70;
    x.beginPath();
    x.arc(tx, ty, 7, 0, Math.PI * 2);
    x.fill();
    x.fillRect(tx - 1, ty + 5, 2, 8);
  }
  // dotted route to the X
  x.setLineDash([12, 10]);
  x.lineWidth = 4;
  x.beginPath();
  x.moveTo(80, 470);
  x.bezierCurveTo(220, 380, 180, 270, 360, 280);
  x.bezierCurveTo(520, 290, 520, 160, 610, 120);
  x.stroke();
  x.setLineDash([]);
  x.strokeStyle = '#a3241b';
  x.lineWidth = 12;
  x.lineCap = 'round';
  x.beginPath();
  x.moveTo(590, 98);
  x.lineTo(636, 144);
  x.moveTo(636, 98);
  x.lineTo(590, 144);
  x.stroke();
  // a small compass rose in the corner
  x.save();
  x.translate(670, 470);
  x.fillStyle = ink;
  for (let k = 0; k < 4; k++) {
    x.rotate(Math.PI / 2);
    x.beginPath();
    x.moveTo(0, -52);
    x.lineTo(10, 0);
    x.lineTo(-10, 0);
    x.closePath();
    x.fill();
  }
  x.restore();
  x.strokeStyle = 'rgba(70,45,22,0.45)';
  x.lineWidth = 3;
  x.strokeRect(22, 22, W - 44, H - 44);
  return tex(c);
}
export function parchmentMap() {
  const g = new THREE.Group();
  const geo = new THREE.PlaneGeometry(2, 1.5, 48, 12);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const X = p.getX(i), Y = p.getY(i);
    p.setZ(i, Math.sin(X * 2.2) * 0.07 + Math.sin(X * 9 + Y * 7) * 0.008 + Math.cos(Y * 3) * 0.02);
  }
  geo.computeVertexNormals();
  const pmat = new THREE.MeshStandardMaterial({ map: parchment(), roughness: 0.92, side: THREE.DoubleSide });
  const sheet = new THREE.Mesh(geo, pmat);
  const rollMat = new THREE.MeshStandardMaterial({ color: 0xcdb284, roughness: 0.9 });
  const roll = (x) => {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 1.58, 32), rollMat);
    r.position.set(x, 0, 0.1);
    const capM = new THREE.MeshStandardMaterial({ color: 0x5a3a20, roughness: 0.6 });
    const capT = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 10), capM);
    capT.position.set(x, 0.82, 0.1);
    const capB = capT.clone();
    capB.position.y = -0.82;
    g.add(capT, capB);
    return r;
  };
  g.add(sheet, roll(-1.05), roll(1.05));
  g.rotation.set(-0.75, 0.25, 0.12);
  return g;
}
