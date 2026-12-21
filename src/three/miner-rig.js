// A poseable, realistic-proportioned miner for the loading screen.
// The body rig (lathe torso, capsule limbs, sculpted head, fists, pose API) is
// adapted from the procedural human in the animation-skills "zach-d-films"
// engine, dressed here as a miner: flannel shirt, denim overalls, leather
// gloves and boots, a hard hat with a working headlamp, and a pickaxe.
import * as THREE from 'three';
import { scanHead } from './scan-head.js';

// ---------- small canvas textures ----------
function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}
function tex(c, { repeat = [1, 1], srgb = false } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function fabricTexture(seed = 11) {
  const r = rng(seed);
  const [c, g] = canvas(128);
  g.fillStyle = '#808080';
  g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 2)
    for (let x = 0; x < 128; x += 2) {
      const v = 110 + ((x + y) % 4 ? 20 : -20) + r() * 30;
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(x, y, 2, 2);
    }
  return tex(c, { repeat: [6, 6] });
}
// Red and black flannel check.
function flannelTexture() {
  const r = rng(21);
  const [c, g] = canvas(128);
  g.fillStyle = '#5e2420';
  g.fillRect(0, 0, 128, 128);
  // the checks: dark and soft, with faded edges
  g.fillStyle = 'rgba(22,14,12,0.42)';
  for (let k = 0; k < 4; k++) {
    g.fillRect(k * 32 + 6, 0, 16, 128);
    g.fillRect(0, k * 32 + 6, 128, 16);
  }
  g.fillStyle = 'rgba(170,110,90,0.10)';
  for (let k = 0; k < 4; k++) {
    g.fillRect(k * 32 + 26, 0, 2, 128);
    g.fillRect(0, k * 32 + 26, 128, 2);
  }
  // weave and wear: fine threads, a few faded and grimy spots
  for (let i = 0; i < 3000; i++) {
    const v = r() < 0.5 ? 'rgba(255,230,210,0.05)' : 'rgba(10,6,6,0.12)';
    g.fillStyle = v;
    g.fillRect(r() * 128, r() * 128, 3, 1);
  }
  for (let i = 0; i < 30; i++) {
    const x = r() * 128;
    const y = r() * 128;
    const gr = g.createRadialGradient(x, y, 0, x, y, 10);
    gr.addColorStop(0, 'rgba(30,22,16,0.22)');
    gr.addColorStop(1, 'rgba(30,22,16,0)');
    g.fillStyle = gr;
    g.fillRect(x - 10, y - 10, 20, 20);
  }
  return tex(c, { repeat: [3, 3], srgb: true });
}
function denimTexture(seed = 4) {
  const r = rng(seed);
  const [c, g] = canvas(128);
  g.fillStyle = '#2c3f60';
  g.fillRect(0, 0, 128, 128);
  // twill: diagonal threads
  for (let i = 0; i < 2600; i++) {
    const v = r() < 0.5 ? 'rgba(200,215,245,0.08)' : 'rgba(8,14,30,0.20)';
    g.fillStyle = v;
    g.fillRect(r() * 128, r() * 128, 3, 1);
  }
  // worn-pale spots where the cloth rubs, and grease and dirt in patches
  for (let i = 0; i < 26; i++) {
    const x = r() * 128;
    const y = r() * 128;
    const gr = g.createRadialGradient(x, y, 0, x, y, 16);
    gr.addColorStop(0, 'rgba(120,140,170,0.18)');
    gr.addColorStop(1, 'rgba(120,140,170,0)');
    g.fillStyle = gr;
    g.fillRect(x - 16, y - 16, 32, 32);
  }
  for (let i = 0; i < 34; i++) {
    const x = r() * 128;
    const y = r() * 128;
    const gr = g.createRadialGradient(x, y, 0, x, y, 12);
    gr.addColorStop(0, 'rgba(40,30,18,0.28)');
    gr.addColorStop(1, 'rgba(40,30,18,0)');
    g.fillStyle = gr;
    g.fillRect(x - 12, y - 12, 24, 24);
  }
  return tex(c, { repeat: [3, 3], srgb: true });
}
function skinTexture(seed = 5) {
  const r = rng(seed);
  const [c, g] = canvas(128);
  g.fillStyle = '#808080';
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 1200; i++) {
    const v = 100 + r() * 60;
    g.fillStyle = `rgba(${v},${v},${v},0.5)`;
    g.fillRect(r() * 128, r() * 128, 1 + r() * 2, 1 + r() * 2);
  }
  return tex(c, { repeat: [3, 3] });
}
function woodTexture(seed = 7) {
  const r = rng(seed);
  const [c, g] = canvas(64, 256);
  g.fillStyle = '#9a6b3f';
  g.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 40; i++) {
    const x = r() * 64;
    g.strokeStyle = `rgba(${r() < 0.5 ? 70 : 170},${r() < 0.5 ? 45 : 120},${r() < 0.5 ? 20 : 70},${0.15 + r() * 0.3})`;
    g.lineWidth = 1 + r() * 2;
    g.beginPath();
    g.moveTo(x, 0);
    for (let y = 0; y <= 256; y += 32) g.lineTo(x + Math.sin(y * 0.02 + i) * 3, y);
    g.stroke();
  }
  return tex(c, { srgb: true });
}

let M = null;
export function minerMaterials() {
  if (M) return M;
  const fab = fabricTexture();
  M = {
    skin: new THREE.MeshPhysicalMaterial({ color: 0xb8805f, roughness: 0.55, sheen: 0.6, sheenColor: new THREE.Color(0xffc8b0), sheenRoughness: 0.5, bumpMap: skinTexture(), bumpScale: 0.6 }),
    dirt: new THREE.MeshStandardMaterial({ color: 0x3a2a1e, roughness: 1, transparent: true, opacity: 0.35 }),
    lip: new THREE.MeshStandardMaterial({ color: 0x9a5548, roughness: 0.45 }),
    hair: new THREE.MeshStandardMaterial({ color: 0x2e1f14, roughness: 0.85, bumpMap: fab, bumpScale: 2 }),
    beard: new THREE.MeshStandardMaterial({ color: 0x4a3324, roughness: 0.95, bumpMap: fab, bumpScale: 3 }),
    eyeWhite: new THREE.MeshPhysicalMaterial({ color: 0xf2eee8, roughness: 0.15, clearcoat: 1 }),
    iris: new THREE.MeshPhysicalMaterial({ color: 0x3d5a73, roughness: 0.2, clearcoat: 1 }),
    mouth: new THREE.MeshStandardMaterial({ color: 0x2a0d0b, roughness: 0.9 }),
    teeth: new THREE.MeshStandardMaterial({ color: 0xece6d6, roughness: 0.4 }),
    flannel: new THREE.MeshStandardMaterial({ map: flannelTexture(), roughness: 0.9, bumpMap: fab, bumpScale: 1.2 }),
    denim: new THREE.MeshStandardMaterial({ map: denimTexture(), color: 0x8c8c94, roughness: 0.88, bumpMap: fab, bumpScale: 1.5 }),
    leather: new THREE.MeshStandardMaterial({ color: 0x4a2f1c, roughness: 0.55 }),
    glove: new THREE.MeshStandardMaterial({ color: 0x6e4c2e, roughness: 0.75, bumpMap: fab, bumpScale: 2 }),
    boot: new THREE.MeshStandardMaterial({ color: 0x2e2018, roughness: 0.6 }),
    sole: new THREE.MeshStandardMaterial({ color: 0x141110, roughness: 0.9 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xc9953f, metalness: 1, roughness: 0.3 }),
    hat: new THREE.MeshPhysicalMaterial({ color: 0xe2a62a, roughness: 0.5, clearcoat: 0.4, clearcoatRoughness: 0.4 }),
    hatScuff: new THREE.MeshStandardMaterial({ color: 0x6b4f1e, roughness: 0.9, transparent: true, opacity: 0.25 }),
    lampBody: new THREE.MeshStandardMaterial({ color: 0x2b2b2e, metalness: 0.7, roughness: 0.35 }),
    lens: new THREE.MeshBasicMaterial({ color: 0xfff3c4, toneMapped: false }),
    steel: new THREE.MeshPhysicalMaterial({ color: 0x9aa0a8, metalness: 1, roughness: 0.38, clearcoat: 0.2 }),
    steelEdge: new THREE.MeshPhysicalMaterial({ color: 0xd8dce2, metalness: 1, roughness: 0.18 }),
    wood: new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.7 }),
  };
  return M;
}

// ---------- torso profile (radius by height in spine space) ----------
const KEYS = [
  [-0.16, 0.155], [-0.08, 0.17], [0.0, 0.168], [0.1, 0.16], [0.2, 0.172],
  [0.3, 0.19], [0.4, 0.2], [0.46, 0.19], [0.51, 0.158], [0.55, 0.104], [0.58, 0.056],
];
function torsoR(y) {
  if (y <= KEYS[0][0]) return KEYS[0][1];
  for (let i = 0; i < KEYS.length - 1; i++) {
    const [y0, r0] = KEYS[i];
    const [y1, r1] = KEYS[i + 1];
    if (y <= y1) {
      const t = (y - y0) / (y1 - y0);
      return r0 + (r1 - r0) * t * t * (3 - 2 * t);
    }
  }
  return KEYS[KEYS.length - 1][1];
}
const SX = 1.13;
const SZ = 0.7;
function torsoShell(y0, y1, offset, { rows = 24, segs = 48, arc = Math.PI * 2, start = Math.PI } = {}) {
  const pts = [];
  for (let i = 0; i <= rows; i++) {
    const y = y0 + (y1 - y0) * (i / rows);
    const off = typeof offset === 'function' ? offset(y) : offset;
    pts.push(new THREE.Vector2(torsoR(y) + off, y));
  }
  const g = new THREE.LatheGeometry(pts, segs, start, arc);
  g.scale(SX, 1, SZ);
  g.computeVertexNormals();
  return g;
}
function rim(y, offset, tube, mat) {
  const g = new THREE.TorusGeometry(torsoR(y) + offset, tube, 8, 48);
  g.rotateX(Math.PI / 2);
  g.scale(SX, 1, SZ);
  const m = new THREE.Mesh(g, mat);
  m.position.y = y;
  return m;
}
function cap(r, len, mat) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 16), mat);
  m.position.y = -len / 2;
  return m;
}
function sph(r, mat, pos = [0, 0, 0], scl = [1, 1, 1], seg = 24) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75)), mat);
  m.position.set(...pos);
  m.scale.set(...scl);
  return m;
}

// ---------- head with hard hat and headlamp ----------
function buildHead(M) {
  const head = new THREE.Group();
  const jaw = new THREE.Group();
  jaw.position.set(0, 0.06, 0);
  head.add(jaw);
  const parts = {};
  // A real scanned face when it has loaded; the sculpted face otherwise.
  const scan = scanHead();
  let mouth = null;
  let teeth = null;
  if (scan) head.add(scan.head);
  else {
    head.add(sph(0.1, M.skin, [0, 0.095, 0], [0.88, 1.1, 1.0], 40));
    head.add(sph(0.08, M.skin, [0, 0.06, 0.022], [1.05, 0.85, 1.0], 32));
    jaw.add(sph(0.05, M.skin, [0, -0.04, 0.06], [1.0, 0.9, 0.85]));
    jaw.add(sph(0.07, M.skin, [0, -0.02, 0.02], [1.08, 0.75, 1.0]));
    // nose
    head.add(sph(0.018, M.skin, [0, 0.083, 0.104], [0.85, 2.0, 1.15]));
    head.add(sph(0.02, M.skin, [0, 0.064, 0.111], [1.3, 0.95, 1.1]));
    // eyes, lids, brows, ears
    for (const s of [-1, 1]) {
      head.add(sph(0.0158, M.eyeWhite, [s * 0.035, 0.11, 0.079]));
      head.add(sph(0.0085, M.iris, [s * 0.035, 0.11, 0.0915], [1, 1, 0.5]));
      head.add(sph(0.0042, M.mouth, [s * 0.035, 0.11, 0.0948], [1, 1, 0.4]));
      const lid = new THREE.Mesh(new THREE.SphereGeometry(0.0168, 20, 10, 0, Math.PI * 2, 0, 1.25), M.skin);
      lid.position.set(s * 0.035, 0.11, 0.079);
      lid.rotation.x = 0.35;
      head.add(lid);
      parts['lid' + s] = lid;
      const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.005, 0.034, 4, 8), M.hair);
      brow.scale.z = 0.6;
      brow.rotation.z = Math.PI / 2 + s * 0.22;
      brow.position.set(s * 0.036, 0.133, 0.094);
      head.add(brow);
      parts['brow' + s] = brow;
      head.add(sph(0.024, M.skin, [s * 0.087, 0.098, -0.005], [0.38, 1, 0.7]));
    }
    // full beard and moustache
    jaw.add(sph(0.072, M.beard, [0, -0.03, 0.03], [1.12, 0.85, 1.02]));
    jaw.add(sph(0.04, M.beard, [0, -0.07, 0.075], [1.1, 1.05, 0.7]));
    for (const s of [-1, 1]) head.add(sph(0.03, M.beard, [s * 0.072, 0.06, 0.03], [0.5, 1.2, 0.9]));
    const mst = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.05, 4, 8), M.beard);
    mst.scale.z = 0.7;
    mst.rotation.z = Math.PI / 2;
    mst.position.set(0, 0.043, 0.104);
    head.add(mst);
    // mouth
    mouth = sph(0.02, M.mouth, [0, 0.026, 0.099], [1.1, 0.1, 0.45]);
    head.add(mouth);
    teeth = sph(0.016, M.teeth, [0, 0.03, 0.095], [1.2, 0.3, 0.4]);
    head.add(teeth);
    // soot smudges on the cheek and brow
    head.add(sph(0.03, M.dirt, [0.05, 0.085, 0.07], [0.8, 0.5, 0.4]));
    head.add(sph(0.025, M.dirt, [-0.03, 0.14, 0.085], [1, 0.35, 0.3]));

  }

  // hard hat: a dome, a ridge and a brim
  const hat = new THREE.Group();
  hat.position.set(0, scan ? 0.128 : 0.135, scan ? -0.01 : -0.004);
  if (scan) hat.scale.setScalar(1.1);
  hat.rotation.x = -0.12;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.118, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), M.hat);
  dome.scale.set(1.0, 0.92, 1.12);
  hat.add(dome);
  const ridge = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 8, 40, Math.PI), M.hat);
  ridge.rotation.y = Math.PI / 2;
  ridge.scale.set(1, 0.95, 1.1);
  hat.add(ridge);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.145, 0.012, 48), M.hat);
  brim.scale.set(1, 1, 1.12);
  brim.position.set(0, 0.002, 0.012);
  hat.add(brim);
  hat.add(sph(0.06, M.hatScuff, [0.06, 0.08, 0.02], [0.6, 0.3, 0.8]));
  // headlamp on the front
  const lamp = new THREE.Group();
  lamp.position.set(0, 0.055, 0.128);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 0.04, 24), M.lampBody);
  body.rotation.x = Math.PI / 2;
  lamp.add(body);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.027, 0.005, 8, 24), M.brass);
  ring.position.z = 0.02;
  lamp.add(ring);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.023, 24), M.lens);
  lens.position.z = 0.021;
  lamp.add(lens);
  hat.add(lamp);
  head.add(hat);

  function setMouth(v) {
    if (!mouth) return;
    jaw.rotation.x = v * 0.2;
    mouth.scale.set(1.1 + v * 0.4, 0.1 + v * 1.6, 0.45);
    teeth.visible = v > 0.15;
  }
  function setBlink(v) {
    if (scan) return scan.setBlink(v);
    for (const s of [-1, 1]) parts['lid' + s].rotation.x = 0.35 + v * 1.25;
  }
  return { head, jaw, lamp, setMouth, setBlink, scanned: !!scan };
}

function glove(M) {
  const g = new THREE.Group();
  g.add(sph(0.048, M.glove, [0, -0.055, 0.005], [0.88, 1.05, 0.66]));
  for (let i = 0; i < 4; i++) g.add(sph(0.016, M.glove, [-0.028 + i * 0.019, -0.102, 0.024], [1, 1, 1.25]));
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.045, 0.05, 16), M.glove);
  cuff.position.y = 0.0;
  g.add(cuff);
  return g;
}

// A pickaxe whose grip is at the origin, handle along -Y... we hold it by the end.
export function pickaxe(M = minerMaterials()) {
  const g = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.9, 12), M.wood);
  handle.position.y = 0.45;
  g.add(handle);
  const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.14, 12), M.leather);
  wrap.position.y = 0.06;
  g.add(wrap);
  const head = new THREE.Group();
  head.position.y = 0.88;
  const eye = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.05), M.steel);
  head.add(eye);
  const pickShape = (dir) => {
    const pts = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      pts.push(new THREE.Vector3(dir * t * 0.32, -t * t * 0.1, 0));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const geo = new THREE.TubeGeometry(curve, 16, 0.022, 8, false);
    // taper toward the tip
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = Math.abs(p.getX(i)) / 0.32;
      const k = 1 - x * 0.85;
      const c = curve.getPoint(Math.min(1, x));
      p.setY(i, c.y + (p.getY(i) - c.y) * k);
      p.setZ(i, p.getZ(i) * k);
    }
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, M.steel);
  };
  head.add(pickShape(1), pickShape(-1));
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.04, 8), M.steelEdge);
  tip.rotation.z = -Math.PI / 2 - 0.5;
  tip.position.set(0.33, -0.11, 0);
  head.add(tip);
  g.add(head);
  g.userData.tip = tip;
  return g;
}

// ---------- full miner ----------
export function makeMiner() {
  const M = minerMaterials();
  const root = new THREE.Group();
  const pelvis = new THREE.Group();
  pelvis.position.y = 0.95;
  root.add(pelvis);
  const spine = new THREE.Group();
  pelvis.add(spine);
  const chest = new THREE.Group();
  chest.position.y = 0.2;
  spine.add(chest);
  const j = { root, pelvis, spine, chest };

  // shirt under the overalls
  spine.add(new THREE.Mesh(torsoShell(-0.18, 0.2, 0), M.denim));
  const upperG = torsoShell(0.18, 0.58, 0);
  upperG.translate(0, -0.2, 0);
  chest.add(new THREE.Mesh(upperG, M.flannel));
  // overalls bib on the chest, and straps over the shoulders
  const bibG = torsoShell(0.14, 0.42, 0.012, { arc: Math.PI * 0.62, start: -Math.PI * 0.31 });
  bibG.translate(0, -0.2, 0);
  chest.add(new THREE.Mesh(bibG, M.denim));
  const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.01), M.denim);
  pocket.position.set(0, 0.1, torsoR(0.3) * SZ + 0.02);
  chest.add(pocket);
  for (const s of [-1, 1]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.26, 0.012), M.denim);
    strap.position.set(s * 0.085, 0.27, 0.03);
    strap.rotation.x = -0.5;
    chest.add(strap);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.4, 0.012), M.denim);
    back.position.set(s * 0.07, 0.12, -torsoR(0.3) * SZ - 0.012);
    back.rotation.z = s * 0.25;
    chest.add(back);
    chest.add(sph(0.014, M.brass, [s * 0.085, 0.215, torsoR(0.42) * SZ + 0.018]));
  }
  // a leather belt with a brass buckle
  spine.add(rim(0.02, 0.012, 0.024, M.leather));
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.012), M.brass);
  buckle.position.set(0, 0.02, torsoR(0.02) * SZ + 0.035);
  spine.add(buckle);

  // neck + head
  const neck = new THREE.Group();
  neck.position.y = 0.36;
  chest.add(neck);
  const neckM = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.058, 0.12, 20), M.skin);
  neckM.position.y = 0.04;
  neck.add(neckM);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.016, 8, 24), M.flannel);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.0;
  neck.add(collar);
  const H = buildHead(M);
  H.head.position.y = 0.085;
  // the scanned face brings its own neck
  if (H.scanned) neckM.visible = false;
  neck.add(H.head);
  j.neck = neck;
  j.head = H.head;

  // arms and legs
  for (const s of [1, -1]) {
    const k = s > 0 ? 'l' : 'r';
    const sh = new THREE.Group();
    sh.position.set(s * 0.215, 0.26, -0.005);
    chest.add(sh);
    sh.add(sph(0.066, M.flannel, [0, -0.01, 0]));
    sh.add(cap(0.056, 0.24, M.flannel));
    const el = new THREE.Group();
    el.position.y = -0.3;
    sh.add(el);
    el.add(sph(0.05, M.flannel));
    // rolled-up sleeve then bare forearm
    const roll = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.016, 8, 20), M.flannel);
    roll.rotation.x = Math.PI / 2;
    roll.position.y = -0.03;
    el.add(roll);
    el.add(cap(0.044, 0.2, M.skin));
    const wr = new THREE.Group();
    wr.position.y = -0.27;
    el.add(wr);
    wr.add(glove(M));
    j[k + 'Sh'] = sh;
    j[k + 'El'] = el;
    j[k + 'Wr'] = wr;

    const hip = new THREE.Group();
    hip.position.set(s * 0.098, -0.06, 0);
    pelvis.add(hip);
    hip.add(cap(0.084, 0.34, M.denim));
    const kn = new THREE.Group();
    kn.position.y = -0.44;
    hip.add(kn);
    kn.add(sph(0.066, M.denim));
    kn.add(cap(0.062, 0.32, M.denim));
    const an = new THREE.Group();
    an.position.y = -0.45;
    kn.add(an);
    // work boot
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.058, 0.16, 18), M.boot);
    shaft.position.y = 0.04;
    an.add(shaft);
    an.add(sph(0.062, M.boot, [0, -0.04, 0.055], [1.0, 0.7, 2.0]));
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.025, 0.27), M.sole);
    sole.position.set(0, -0.078, 0.05);
    an.add(sole);
    j[k + 'Hip'] = hip;
    j[k + 'Kn'] = kn;
    j[k + 'An'] = an;
  }

  root.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = !o.material.transparent;
      o.receiveShadow = true;
    }
  });

  const JOINTS = ['pelvis', 'spine', 'chest', 'neck', 'head', 'lSh', 'lEl', 'lWr', 'rSh', 'rEl', 'rWr', 'lHip', 'lKn', 'lAn', 'rHip', 'rKn', 'rAn'];
  return {
    root,
    j,
    lamp: H.lamp,
    setMouth: H.setMouth,
    setBlink: H.setBlink,
    setPose(p = {}) {
      for (const k of JOINTS) {
        const v = p[k] || [0, 0, 0];
        j[k].rotation.set(v[0], v[1], v[2], 'YXZ');
      }
      j.pelvis.position.y = 0.95 + (p.drop || 0);
    },
  };
}
