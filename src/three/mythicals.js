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
  const bronze = new THREE.MeshStandardMaterial({ color: 0x5f8a6e, metalness: 0.75, roughness: 0.55 });
  const oldWood = new THREE.MeshStandardMaterial({ color: 0x4a3222, roughness: 0.95 });
  g.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material;
    if (m.metalness >= 0.99 && m.color?.r > 0.5) o.material = bronze; // brass trim turns to old bronze
    else if (m.map && m.metalness === 0) o.material = oldWood;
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
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Golden Pharaoh Mask: a polished gold face, a striped gold and lapis
// headdress, kohl-lined eyes, a cobra on the brow and a braided beard.
export function pharaohMask() {
  const g = new THREE.Group();
  const gold = new THREE.MeshPhysicalMaterial({ color: 0xffc23d, metalness: 1, roughness: 0.16, clearcoat: 0.6, envMapIntensity: 1.6 });
  const lapis = new THREE.MeshStandardMaterial({ color: 0x1b3a8c, roughness: 0.35, metalness: 0.2 });
  const stripe = new THREE.MeshPhysicalMaterial({ map: stripes('#ffc23d', '#1b3a8c', 22), metalness: 0.7, roughness: 0.25, clearcoat: 0.5 });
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
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.86, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), stripe);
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

  // Eyes: white almonds with dark pupils and long kohl wings.
  for (const ex of [-0.23, 0.23]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 12), white);
    eye.scale.set(1.25, 0.5, 0.3);
    eye.position.set(ex, 0.35, 0.82);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), kohl);
    pupil.position.set(ex, 0.35, 0.86);
    pupil.scale.set(1, 1, 0.4);
    const wing = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.24, 4, 8), kohl);
    wing.rotation.z = Math.PI / 2 + Math.sign(ex) * 0.18;
    wing.position.set(ex + Math.sign(ex) * 0.12, 0.34, 0.83);
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.26, 4, 8), lapis);
    brow.rotation.z = Math.PI / 2 - Math.sign(ex) * 0.12;
    brow.position.set(ex + Math.sign(ex) * 0.03, 0.5, 0.82);
    g.add(eye, pupil, wing, brow);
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

// Scales for the dragon egg, drawn as overlapping arcs. Returns a colour
// texture and a bump map from the same drawing.
function scaleTextures() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const x = c.getContext('2d');
  const b = document.createElement('canvas');
  b.width = b.height = 512;
  const y = b.getContext('2d');
  y.fillStyle = '#000';
  y.fillRect(0, 0, 512, 512);
  const rows = 26;
  const cols = 22;
  const w = 512 / cols;
  const h = 512 / rows;
  for (let r = rows; r >= -1; r--) {
    for (let k = -1; k <= cols; k++) {
      const cx = k * w + (r % 2 ? w / 2 : 0);
      const cy = r * h;
      const grad = x.createRadialGradient(cx, cy - h * 0.3, 2, cx, cy, w * 0.75);
      const t = r / rows;
      grad.addColorStop(0, `hsl(${30 + t * 16}, 95%, ${55 - t * 8}%)`);
      grad.addColorStop(0.65, `hsl(${2 + t * 10}, 90%, ${30 - t * 6}%)`);
      grad.addColorStop(1, '#1a0603');
      x.fillStyle = grad;
      x.beginPath();
      x.ellipse(cx, cy, w * 0.62, h * 1.05, 0, 0, Math.PI);
      x.fill();
      const gb = y.createRadialGradient(cx, cy, 1, cx, cy, w * 0.62);
      gb.addColorStop(0, '#fff');
      gb.addColorStop(1, '#000');
      y.fillStyle = gb;
      y.beginPath();
      y.ellipse(cx, cy, w * 0.62, h * 1.05, 0, 0, Math.PI);
      y.fill();
    }
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  const bump = new THREE.CanvasTexture(b);
  bump.wrapS = THREE.RepeatWrapping;
  return { map, bump };
}

// Dragon Egg: a scaled egg in ember red and gold, resting in a nest of dark
// rock with a warm glow coming through the cracks.
export function dragonEgg() {
  const g = new THREE.Group();
  const pts = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const a = t * Math.PI;
    const r = Math.sin(a) * (0.72 - 0.14 * Math.cos(a)) * (1 + 0.08 * Math.sin(a));
    pts.push(new THREE.Vector2(Math.max(0.0001, r), -Math.cos(a) * 1.05));
  }
  const { map, bump } = scaleTextures();
  const shell = new THREE.MeshPhysicalMaterial({ map, bumpMap: bump, bumpScale: 3, metalness: 0.35, roughness: 0.4, clearcoat: 0.25, clearcoatRoughness: 0.4, iridescence: 0.2, iridescenceIOR: 1.4, envMapIntensity: 0.7 });
  const egg = new THREE.Mesh(new THREE.LatheGeometry(pts, 64), shell);
  egg.rotation.z = 0.12;
  g.add(egg);
  // The nest: dark rocks round the base.
  const rock = new THREE.MeshStandardMaterial({ color: 0x2c2522, roughness: 0.95, flatShading: true });
  const r = rand(5);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + r() * 0.3;
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.22 + r() * 0.12, 0), rock);
    m.position.set(Math.cos(a) * 0.72, -0.95 + r() * 0.08, Math.sin(a) * 0.6);
    m.rotation.set(r() * 3, r() * 3, r() * 3);
    g.add(m);
  }
  // Embers glowing between the rocks.
  const ember = new THREE.MeshBasicMaterial({ color: 0xff7a1a, toneMapped: false });
  for (let i = 0; i < 6; i++) {
    const a = r() * Math.PI * 2;
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.05 + r() * 0.04, 10, 8), ember);
    m.position.set(Math.cos(a) * 0.6, -0.9, Math.sin(a) * 0.5);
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
  const velvet = new THREE.MeshStandardMaterial({ color: 0x8c0f22, roughness: 1 });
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
