// Mythical treasures: rare finds that unlock at level milestones and pay out
// gold and diamonds. Each is a small hero object, built from primitives.
import * as THREE from 'three';
import { chest } from './models.js';
import { coinHeap, gold as goldMat } from './treasure.js';
import { stone } from './gems.js';

const rand = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

// Ancient Treasure Chest: weathered wood, green-bronze fittings, lid thrown
// open and spilling gold coins and cut stones.
export function ancientChest() {
  const g = chest();
  const bronze = new THREE.MeshStandardMaterial({ color: 0xffffff, map: verdigris(), metalness: 0.7, roughness: 0.5 });
  let oldWood = null;
  g.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material;
    if (m.metalness >= 0.99 && m.color?.r > 0.5) o.material = bronze; // brass trim turns to old bronze
    else if (m.map && m.metalness === 0) {
      oldWood ||= new THREE.MeshStandardMaterial({ color: 0x9a7a62, map: m.map, roughness: 0.92 });
      o.material = oldWood;
    }
  });
  g.userData.lid.rotation.x = -1.15;
  const heap = coinHeap({ count: 140, rx: 0.95, rz: 0.55, height: 0.42, y: 1.04, seed: 4, material: goldMat() });
  g.add(heap);
  const stones = [['ruby', -0.45, 0.1], ['emerald', 0.4, -0.05], ['sapphire', 0.05, 0.28], ['diamond', -0.1, -0.2]];
  for (const [kind, x, z] of stones) {
    const s = stone(kind);
    s.scale.setScalar(0.22);
    s.position.set(x, 1.42, z);
    g.add(s);
  }
  g.rotation.y = -0.45;
  return g;
}

// Old bronze: brown metal with green verdigris blooms and bright worn edges.
function verdigris() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  const r = rand(21);
  x.fillStyle = '#7a5a34';
  x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) {
    const g = x.createRadialGradient(0, 0, 0, 0, 0, 10 + r() * 30);
    const k = r();
    g.addColorStop(0, k < 0.6 ? 'rgba(84,160,128,0.7)' : 'rgba(176,128,70,0.55)');
    g.addColorStop(1, 'rgba(84,160,128,0)');
    x.save();
    x.translate(r() * 256, r() * 256);
    x.fillStyle = g;
    x.fillRect(-40, -40, 80, 80);
    x.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Hammered gold leaf: warm gold with soft dents and slight colour variation.
function goldLeaf() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  const r = rand(33);
  x.fillStyle = '#f4b938';
  x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 260; i++) {
    const s = 6 + r() * 14;
    const g = x.createRadialGradient(0, 0, 0, 0, 0, s);
    g.addColorStop(0, r() < 0.5 ? 'rgba(255,232,150,0.35)' : 'rgba(170,110,20,0.3)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.save();
    x.translate(r() * 256, r() * 256);
    x.fillStyle = g;
    x.fillRect(-s, -s, s * 2, s * 2);
    x.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// A striped canvas texture for the pharaoh's headdress and beard.
function stripes(a, b, n = 18, vertical = false) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  for (let i = 0; i < n; i++) {
    x.fillStyle = i % 2 ? b : a;
    if (vertical) x.fillRect((i * 256) / n, 0, 256 / n + 1, 256);
    else x.fillRect(0, (i * 256) / n, 256, 256 / n + 1);
  }
  // thin dark inlay lines between the bands, and a little wear
  x.fillStyle = 'rgba(40,24,6,0.55)';
  for (let i = 1; i < n; i++) {
    if (vertical) x.fillRect((i * 256) / n - 0.6, 0, 1.2, 256);
    else x.fillRect(0, (i * 256) / n - 0.6, 256, 1.2);
  }
  const r = rand(n * 7);
  for (let i = 0; i < 500; i++) {
    x.fillStyle = `rgba(${r() < 0.5 ? '255,240,200' : '20,10,0'},${r() * 0.12})`;
    x.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Golden Pharaoh Mask: a polished gold face, a striped gold and lapis
// headdress, kohl-lined eyes, a cobra on the brow and a braided beard.
export function pharaohMask() {
  const g = new THREE.Group();
  const leaf = goldLeaf();
  const gold = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: leaf, roughnessMap: leaf, metalness: 1, roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.2, envMapIntensity: 1.6 });
  const lapis = new THREE.MeshPhysicalMaterial({ color: 0x1a3590, roughness: 0.12, metalness: 0.1, clearcoat: 1, envMapIntensity: 1.2 });
  const stripe = new THREE.MeshPhysicalMaterial({ map: stripes('#f2b532', '#1a3590', 26), metalness: 0.65, roughness: 0.22, clearcoat: 0.9, clearcoatRoughness: 0.08, envMapIntensity: 1.4 });
  const kohl = new THREE.MeshStandardMaterial({ color: 0x0c0c14, roughness: 0.3 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.3 });

  // The headdress: a flared cloth hood behind the face, falling to the shoulders.
  const hoodPts = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const y = 1.25 - t * 2.6;
    const r = t < 0.35 ? 0.78 + Math.sin(t / 0.35 * Math.PI / 2) * 0.28 : 1.06 + (t - 0.35) * 0.95;
    hoodPts.push(new THREE.Vector2(r, y));
  }
  const hoodGeo = new THREE.LatheGeometry(hoodPts, 48, Math.PI * 0.24, Math.PI * 1.52);
  const hood = new THREE.Mesh(hoodGeo, stripe);
  hood.material.side = THREE.DoubleSide;
  hood.scale.set(1, 1, 0.75);
  hood.position.z = -0.12;
  // A crown dome on top of the hood.
  const radial = new THREE.MeshPhysicalMaterial({ map: stripes('#f2b532', '#1a3590', 40, true), metalness: 0.65, roughness: 0.22, clearcoat: 0.9, clearcoatRoughness: 0.08, envMapIntensity: 1.4 });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.86, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), radial);
  dome.position.y = 1.18;
  dome.scale.set(1.08, 0.55, 0.85);
  dome.position.z = -0.12;

  // The face: a squashed sphere, pulled forward at the nose and chin.
  const faceGeo = new THREE.SphereGeometry(0.78, 64, 48);
  const p = faceGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    let y = p.getY(i);
    let z = p.getZ(i);
    if (y < -0.2) y *= 1.25; // longer jaw
    const front = Math.max(0, z / 0.78);
    // Nose ridge.
    z += Math.exp(-((x * x) / 0.012) - ((y + 0.05) ** 2) / 0.09) * 0.16 * front;
    // Brow ridge.
    z += Math.exp(-((y - 0.2) ** 2) / 0.006) * 0.05 * front;
    // Eye sockets.
    for (const ex of [-0.27, 0.27]) z -= Math.exp(-((x - ex) ** 2) / 0.012 - ((y - 0.1) ** 2) / 0.005) * 0.06 * front;
    p.setXYZ(i, x * 0.86, y, z * 0.7);
  }
  faceGeo.computeVertexNormals();
  const face = new THREE.Mesh(faceGeo, gold);
  face.position.set(0, 0.25, 0.32);

  // Eyes: large inlaid almonds of white quartz with obsidian irises, outlined
  // in kohl with a long swept wing, under a thick lapis brow.
  const obsidian = new THREE.MeshPhysicalMaterial({ color: 0x0a0806, roughness: 0.05, clearcoat: 1 });
  const quartz = new THREE.MeshPhysicalMaterial({ color: 0xf2ede2, roughness: 0.18, clearcoat: 0.8 });
  for (const ex of [-0.24, 0.24]) {
    const sx = Math.sign(ex);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.1, 32, 16), quartz);
    eye.scale.set(1.55, 0.62, 0.32);
    eye.position.set(ex, 0.34, 0.815);
    eye.rotation.z = sx * -0.08;
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.052, 24, 16), obsidian);
    iris.scale.set(1, 1, 0.35);
    iris.position.set(ex - sx * 0.01, 0.335, 0.845);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.014, 8, 40), kohl);
    ring.scale.set(1.6, 0.68, 1);
    ring.position.set(ex, 0.34, 0.82);
    ring.rotation.z = sx * -0.08;
    const wing = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.2, 4, 8), kohl);
    wing.rotation.z = Math.PI / 2 + sx * 0.28;
    wing.position.set(ex + sx * 0.2, 0.31, 0.79);
    const brow = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.028, 8, 24, Math.PI * 0.62), lapis);
    brow.rotation.z = Math.PI * 0.19;
    brow.scale.set(1, 0.5, 1);
    brow.position.set(ex, 0.4, 0.81);
    g.add(eye, iris, ring, wing, brow);
  }
  // Lips.
  const lips = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.16, 4, 10), gold);
  lips.rotation.z = Math.PI / 2;
  lips.position.set(0, -0.12, 0.84);

  // The cobra on the brow.
  const cobra = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.22, 4, 10), gold);
  const hoodC = new THREE.Mesh(new THREE.SphereGeometry(0.09, 20, 12), lapis);
  hoodC.scale.set(1, 1.3, 0.35);
  hoodC.position.y = 0.12;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), gold);
  head.position.set(0, 0.2, 0.04);
  cobra.add(body, hoodC, head);
  cobra.position.set(0, 0.86, 0.66);
  cobra.rotation.x = -0.25;

  // The beard: a braided, striped column below the chin.
  const beard = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.07, 0.42, 20), new THREE.MeshPhysicalMaterial({ map: stripes('#ffc23d', '#1b3a8c', 10), metalness: 0.7, roughness: 0.25 }));
  beard.position.set(0, -0.62, 0.62);
  beard.rotation.x = 0.3;

  // A broad collar of gold and lapis bands.
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.12, 12, 48, Math.PI), stripe);
  collar.rotation.set(Math.PI / 2 + 0.25, 0, Math.PI);
  collar.position.set(0, -0.95, 0.15);
  collar.scale.set(1.05, 0.7, 1);

  g.add(hood, dome, face, lips, cobra, beard, collar);
  g.rotation.set(0.05, -0.35, 0);
  return g;
}

// Dragon Egg: an egg covered in real overlapping scales (one instanced mesh),
// ember red at the base fading to gold at the tip, with molten light glowing
// between the scales, resting in a nest of dark rock and embers.
export function dragonEgg() {
  const g = new THREE.Group();
  const prof = (t) => {
    const a = t * Math.PI;
    return { r: Math.sin(a) * (0.72 - 0.14 * Math.cos(a)) * (1 + 0.08 * Math.sin(a)), y: -Math.cos(a) * 1.05 };
  };
  const pts = [];
  for (let i = 0; i <= 48; i++) {
    const { r, y } = prof(i / 48);
    pts.push(new THREE.Vector2(Math.max(0.0001, r * 0.97), y * 0.985));
  }
  // The core: molten orange that shows through the gaps between scales.
  const core = new THREE.Mesh(
    new THREE.LatheGeometry(pts, 64),
    new THREE.MeshStandardMaterial({ color: 0x3a0a02, emissive: 0xff5a10, emissiveIntensity: 0.7, roughness: 0.6 })
  );
  g.add(core);
  // One scale: a flattened teardrop shield, round at the top, pointed at the
  // bottom, with a raised keel. Local X = around, Y = up the egg, Z = out.
  const sg = new THREE.SphereGeometry(1, 16, 12);
  const sp = sg.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    let x = sp.getX(i), y = sp.getY(i), z = sp.getZ(i);
    if (y < 0) x *= 1 + y * 0.55;
    z = z * 0.22 + Math.exp(-(x * x) / 0.06) * 0.12 * Math.max(0, z);
    sp.setXYZ(i, x, y - 0.55, z);
  }
  sg.computeVertexNormals();
  const scaleMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0.35, roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.2, iridescence: 0.18, iridescenceIOR: 1.5, envMapIntensity: 0.75 });
  const rows = 24;
  const list = [];
  for (let row = 1; row < rows; row++) {
    const t = row / rows;
    const { r, y } = prof(t);
    const n = Math.max(6, Math.round((Math.PI * 2 * r) / 0.15));
    for (let k = 0; k < n; k++) list.push({ t, r, y, a: ((k + (row % 2) * 0.5) / n) * Math.PI * 2, n });
  }
  const im = new THREE.InstancedMesh(sg, scaleMat, list.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.28);
  const pos = new THREE.Vector3(), sc = new THREE.Vector3(), basis = new THREE.Matrix4();
  const base = new THREE.Color(0x5c0a05), mid = new THREE.Color(0xc42c14), tip = new THREE.Color(0xffb640), col = new THREE.Color();
  const r = rand(11);
  list.forEach((s, i) => {
    const d0 = prof(Math.max(0, s.t - 0.01)), d1 = prof(Math.min(1, s.t + 0.01));
    const dr = d1.r - d0.r, dy = d1.y - d0.y;
    const up = new THREE.Vector3(Math.cos(s.a) * dr, dy, Math.sin(s.a) * dr).normalize();
    const around = new THREE.Vector3(-Math.sin(s.a), 0, Math.cos(s.a));
    const out = new THREE.Vector3().crossVectors(around, up).normalize();
    if (out.x * Math.cos(s.a) + out.z * Math.sin(s.a) < 0) out.negate();
    const ar = new THREE.Vector3().crossVectors(up, out);
    basis.makeBasis(ar, up, out);
    q.setFromRotationMatrix(basis).multiply(tilt);
    pos.set(Math.cos(s.a) * s.r, s.y, Math.sin(s.a) * s.r);
    const w = Math.min(0.1, ((Math.PI * 2 * s.r) / s.n) * 0.62);
    sc.set(w, 0.075, 0.09);
    m4.compose(pos, q, sc);
    im.setMatrixAt(i, m4);
    const h = s.t;
    col.copy(base).lerp(mid, Math.min(1, h * 1.4));
    if (h > 0.72) col.lerp(tip, ((h - 0.72) / 0.28) * 0.85);
    col.offsetHSL((r() - 0.5) * 0.02, 0, (r() - 0.5) * 0.08);
    im.setColorAt(i, col);
  });
  g.add(im);
  // A cap scale at the very top.
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 10), new THREE.MeshPhysicalMaterial({ color: 0xffc85a, metalness: 0.6, roughness: 0.3, clearcoat: 0.6 }));
  cap.position.y = 1.03;
  cap.scale.y = 0.5;
  g.add(cap);
  g.children.forEach((c) => (c.rotation.z = 0.12));
  // The nest: dark rocks round the base, with embers between.
  const rock = new THREE.MeshStandardMaterial({ color: 0x2c2522, roughness: 0.95, flatShading: true });
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2 + r() * 0.3;
    const geo = new THREE.DodecahedronGeometry(0.2 + r() * 0.12, 0);
    const p = geo.attributes.position;
    for (let j = 0; j < p.count; j++) p.setXYZ(j, p.getX(j) * (0.85 + r() * 0.3), p.getY(j) * (0.7 + r() * 0.3), p.getZ(j) * (0.85 + r() * 0.3));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, rock);
    m.position.set(Math.cos(a) * 0.74, -0.97 + r() * 0.08, Math.sin(a) * 0.62);
    m.rotation.set(r() * 3, r() * 3, r() * 3);
    g.add(m);
  }
  const ember = new THREE.MeshBasicMaterial({ color: 0xff8a2a, toneMapped: false });
  for (let i = 0; i < 9; i++) {
    const a = r() * Math.PI * 2;
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.04 + r() * 0.04, 0), ember);
    m.position.set(Math.cos(a) * 0.62, -0.92, Math.sin(a) * 0.52);
    g.add(m);
  }
  g.rotation.x = 0.12;
  return g;
}

// Crown of the Mountain King: a gold band with eight points, each tipped with
// a pearl, set with cut stones round the band, over a red velvet cap.
export function mountainCrown() {
  const g = new THREE.Group();
  const gold = new THREE.MeshPhysicalMaterial({ color: 0xffc23d, metalness: 1, roughness: 0.15, clearcoat: 0.7, envMapIntensity: 1.7 });
  const velvet = new THREE.MeshPhysicalMaterial({ color: 0x7a0a1c, roughness: 0.9, sheen: 1, sheenRoughness: 0.4, sheenColor: 0xff5a78 });
  const pearl = new THREE.MeshPhysicalMaterial({ color: 0xfaf4ea, roughness: 0.2, iridescence: 0.8, sheen: 1, sheenColor: 0xffe9f0 });
  const R = 1;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(R, R * 0.96, 0.42, 64, 1, true), gold);
  band.material.side = THREE.DoubleSide;
  const rimTop = new THREE.Mesh(new THREE.TorusGeometry(R, 0.05, 12, 64), gold);
  rimTop.rotation.x = Math.PI / 2;
  rimTop.position.y = 0.21;
  const rimBot = rimTop.clone();
  rimBot.position.y = -0.21;
  rimBot.scale.setScalar(0.97);
  g.add(band, rimTop, rimBot);
  // Ermine trim: soft white fur round the base with black tail tips.
  const ermine = new THREE.Mesh(new THREE.TorusGeometry(R * 1.0, 0.11, 16, 72), new THREE.MeshPhysicalMaterial({ color: 0xf6f1e8, roughness: 1, sheen: 1, sheenRoughness: 0.6, sheenColor: 0xffffff }));
  ermine.rotation.x = Math.PI / 2;
  ermine.position.y = -0.27;
  ermine.scale.set(1.03, 1.03, 0.9);
  g.add(ermine);
  const tailM = new THREE.MeshStandardMaterial({ color: 0x141210, roughness: 0.8 });
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2 + 0.2;
    const t = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.07, 3, 6), tailM);
    t.position.set(Math.sin(a) * R * 1.13, -0.27, Math.cos(a) * R * 1.13);
    g.add(t);
  }
  const cap = new THREE.Mesh(new THREE.SphereGeometry(R * 0.94, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), velvet);
  cap.scale.y = 0.5;
  cap.position.y = 0.05;
  g.add(cap);
  // Points: flat fleur-ish spikes round the top.
  const N = 8;
  const spike = new THREE.Shape();
  spike.moveTo(-0.26, 0);
  spike.quadraticCurveTo(-0.12, 0.3, -0.04, 0.8);
  spike.lineTo(0.04, 0.8);
  spike.quadraticCurveTo(0.12, 0.3, 0.26, 0);
  spike.closePath();
  const spikeGeo = new THREE.ExtrudeGeometry(spike, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 });
  const kinds = ['ruby', 'sapphire', 'emerald', 'diamond'];
  for (let k = 0; k < N; k++) {
    const a = (k / N) * Math.PI * 2;
    const s = new THREE.Mesh(spikeGeo, gold);
    s.position.set(Math.sin(a) * R, 0.2, Math.cos(a) * R);
    s.rotation.y = a;
    s.translateZ(-0.025);
    g.add(s);
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 14), pearl);
    p.position.set(Math.sin(a) * R, 1.06, Math.cos(a) * R);
    g.add(p);
    // A cut stone set in the band below each point.
    const st = stone(kinds[k % kinds.length]);
    st.scale.setScalar(0.13);
    const holder = new THREE.Group();
    holder.add(st);
    st.children[0].rotation.set(Math.PI / 2, 0, 0);
    holder.position.set(Math.sin(a) * (R + 0.04), 0, Math.cos(a) * (R + 0.04));
    holder.rotation.y = a;
    g.add(holder);
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.022, 8, 24), gold);
    bezel.position.copy(holder.position);
    bezel.rotation.y = a;
    g.add(bezel);
  }
  // A cross-and-orb on the very top.
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 24, 16), gold);
  orb.position.y = 0.62;
  g.add(orb);
  g.rotation.set(0.32, 0.2, 0);
  return g;
}
