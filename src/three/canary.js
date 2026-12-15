// The pet canary: a round, soft cartoon bird built from code (no model files).
// Its body and head are covered in soft down (shell fur: thin see-through
// copies of each surface, each showing fewer strands), so it looks feathered
// instead of plastic (Hasan picked "cute, soft feathers", 2026-12-15).
// Five looks as it grows: a fluffy Chick, the Canary, the Lantern Canary with a
// tiny miner's hard hat and lamp, the Golden Canary with polished gold
// feathers, and the Crystal Canary that shimmers like ice with a gem crown.
//
//   makeCanary(stage, { lite })  -> { root, update(time), chirp(), hop() }
//
// The bird faces +z with its feet at y = 0 and stands about 1.3 units tall.
// `lite` uses cheaper materials for the 3D mine on the home screen.
import * as THREE from 'three';

// Soft scalloped feather pattern: rows of overlapping feather tips, used as a
// bump map (and a light tint) so the body reads as feathers, not plastic.
let featherTex = null;
function feathers() {
  if (featherTex) return featherTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 256, 256);
  const rows = 14;
  const cols = 12;
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < cols + 1; k++) {
      const x = (k + (r % 2) * 0.5) * (256 / cols);
      const y = r * (256 / rows);
      const w = 256 / cols;
      const grad = g.createRadialGradient(x, y + w * 0.55, w * 0.1, x, y + w * 0.4, w * 0.75);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.7, 'rgba(238,238,238,1)');
      grad.addColorStop(1, 'rgba(205,205,205,1)');
      g.fillStyle = grad;
      g.beginPath();
      g.ellipse(x, y + w * 0.45, w * 0.62, w * 0.72, 0, 0, Math.PI * 2);
      g.fill();
      // the shaft of each feather
      g.strokeStyle = 'rgba(200,200,200,0.6)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(x, y + w * 0.05);
      g.lineTo(x, y + w * 0.85);
      g.stroke();
    }
  }
  featherTex = new THREE.CanvasTexture(c);
  featherTex.wrapS = featherTex.wrapT = THREE.RepeatWrapping;
  featherTex.colorSpace = THREE.SRGBColorSpace;
  featherTex.repeat.set(4, 4);
  return featherTex;
}

export const STAGE_LOOKS = {
  chick: { body: 0xffd84a, belly: 0xfff0b0, wing: 0xffd24a, tip: 0xf2b72a, beak: 0xff9f3a, cheek: 0xffa3a3, head: 0.46, fluff: 1.4, tail: 0.4, wingSize: 0.75 },
  canary: { body: 0xffc400, belly: 0xffe066, wing: 0xffc400, tip: 0xc98a00, beak: 0xff8c2e, cheek: 0xff9b8a, head: 0.4, fluff: 1, tail: 1, wingSize: 1 },
  lantern: { body: 0xffb800, belly: 0xffdc5a, wing: 0xffb400, tip: 0xa86d00, beak: 0xff7f24, cheek: 0xff8f80, head: 0.4, fluff: 1, tail: 1.1, wingSize: 1.05, helmet: 0xf2b316 },
  golden: { body: 0xffc23a, belly: 0xffe08a, wing: 0xf5a80f, tip: 0x9a5a00, beak: 0xffffff, cheek: 0xff9a6a, head: 0.4, fluff: 0.9, tail: 1.25, wingSize: 1.1, metal: true, helmet: 0xd9dde3, gem: 0xe8173a },
  crystal: { body: 0xbfefff, belly: 0xf2fdff, wing: 0x8fdcff, tip: 0x4a9bff, beak: 0xffd447, cheek: 0xffb3e6, head: 0.4, fluff: 0.8, tail: 1.4, wingSize: 1.15, crystal: true, crown: true },
};

export function featherMat(color, look, lite, { part = 'body' } = {}) {
  const tex = feathers();
  if (look.metal) {
    return new THREE.MeshPhysicalMaterial({ color, map: tex, bumpMap: tex, bumpScale: 0.35, metalness: 0.85, roughness: part === 'belly' ? 0.34 : 0.26, clearcoat: lite ? 0 : 0.7, clearcoatRoughness: 0.2, envMapIntensity: 1.6 });
  }
  if (look.crystal) {
    return new THREE.MeshPhysicalMaterial({ color, map: tex, bumpMap: tex, bumpScale: 0.25, metalness: 0.1, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08, iridescence: lite ? 0.4 : 1, iridescenceIOR: 1.7, iridescenceThicknessRange: [200, 700], emissive: 0x2a8fd0, emissiveIntensity: 0.28, envMapIntensity: 1.8 });
  }
  if (lite) return new THREE.MeshStandardMaterial({ color, map: tex, bumpMap: tex, bumpScale: 0.5 * look.fluff, roughness: 0.62 });
  return new THREE.MeshPhysicalMaterial({
    color,
    map: tex,
    bumpMap: tex,
    bumpScale: 0.35 * look.fluff,
    roughness: 0.78,
    sheen: 0.6,
    sheenRoughness: 0.4,
    sheenColor: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.25),
  });
}

// ---------- Soft down ----------
// Each shell pushes the surface out a little further and keeps fewer strands;
// strands are drawn in the shader (no texture), thick at the root, tapered at
// the tip, a touch darker deep in the down. All shells share one shader.
function furMaterial(color, look, shell, len, density, stacked = false) {
  const m = look.metal
    ? new THREE.MeshStandardMaterial({ color, metalness: 0.75, roughness: 0.32, envMapIntensity: 1.5 })
    : look.crystal
      ? new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.1, emissive: 0x2a8fd0, emissiveIntensity: 0.22, envMapIntensity: 1.6 })
      : new THREE.MeshStandardMaterial({ color, roughness: 0.88 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uShell = { value: shell };
    sh.uniforms.uLen = { value: len };
    sh.uniforms.uDen = { value: density };
    // Stacked: every shell lives in one mesh and reads its height from the
    // aShell attribute, so the whole coat is one draw call instead of one per shell.
    const head = stacked
      ? 'uniform float uLen; attribute float aShell; varying float vShell; varying vec2 vFurUv;\n'
      : 'uniform float uShell; uniform float uLen; varying float vShell; varying vec2 vFurUv;\n';
    const s = stacked ? 'aShell' : 'uShell';
    sh.vertexShader = head + sh.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>\n transformed += normal * uLen * ${s}; transformed.y -= 0.25 * uLen * ${s} * ${s}; vFurUv = uv; vShell = ${s};`
    );
    sh.fragmentShader = 'uniform float uDen; varying float vShell; varying vec2 vFurUv;\n' + sh.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      vec2 g = vFurUv * vec2(uDen * 2.0, uDen);
      float rnd = fract(sin(dot(floor(g), vec2(12.9898, 78.233))) * 43758.5453);
      float d = length(fract(g) - 0.5) * 2.0;
      float top = 0.55 + 0.45 * rnd;
      if (vShell > 0.0 && (vShell > top || d > (1.0 - vShell / top) * 1.35)) discard;
      diffuseColor.rgb *= mix(0.6, 1.08, vShell) * (0.92 + 0.16 * rnd);`
    );
  };
  m.customProgramCacheKey = () => (stacked ? 'canary-fur-stack' : 'canary-fur');
  return m;
}

// The same geometry repeated n times in one buffer, with aShell = 1/n .. 1.
function stackGeometry(geo, n) {
  const src = geo;
  const count = src.attributes.position.count;
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) {
    const a = src.attributes[name];
    if (!a) continue;
    const arr = new Float32Array(a.array.length * n);
    for (let i = 0; i < n; i++) arr.set(a.array, i * a.array.length);
    out.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize));
  }
  const shell = new Float32Array(count * n);
  for (let i = 0; i < n; i++) shell.fill((i + 1) / n, i * count, (i + 1) * count);
  out.setAttribute('aShell', new THREE.BufferAttribute(shell, 1));
  if (src.index) {
    const idx = src.index.array;
    const big = count * n > 65535;
    const arr = big ? new Uint32Array(idx.length * n) : new Uint16Array(idx.length * n);
    for (let i = 0; i < n; i++) for (let k = 0; k < idx.length; k++) arr[i * idx.length + k] = idx[k] + i * count;
    out.setIndex(new THREE.BufferAttribute(arr, 1));
  }
  return out;
}

// Gives a mesh a coat of down: its own material becomes the root layer and
// `shells` see-through layers sit just above it (they follow its scale), all
// drawn together as one mesh.
function furCoat(mesh, color, look, { shells, len = 0.035, density = 150 }) {
  mesh.material = furMaterial(color, look, 0, len, density);
  const coat = new THREE.Mesh(stackGeometry(mesh.geometry, shells), furMaterial(color, look, 0, len, density, true));
  coat.renderOrder = 1;
  mesh.add(coat);
}
// how far the down stands off the skin, so eyes, cheeks and beak sit on top
const FUR = 0.035;

export const sphere = (r, mat, seg = 32) => new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75)), mat);

// One feather blade: a flattened, pointed ellipsoid, rooted at the origin and
// running along -y.
export function blade(len, width, mat) {
  const geo = new THREE.SphereGeometry(1, 18, 12);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    // narrower towards the tip, a little wider near the root
    const taper = 1 - Math.max(0, -y) * 0.55;
    pos.setX(i, pos.getX(i) * width * taper);
    pos.setZ(i, pos.getZ(i) * width * 0.22 * taper);
    pos.setY(i, y * len * 0.5 - len * 0.5);
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

export function makeCanary(stage = 'canary', { lite = false } = {}) {
  const look = STAGE_LOOKS[stage] || STAGE_LOOKS.canary;
  const root = new THREE.Group();
  const bird = new THREE.Group(); // everything above the feet (hops and bobs)
  root.add(bird);

  const bodyM = featherMat(look.body, look, lite);
  const bellyM = featherMat(look.belly, look, lite, { part: 'belly' });
  const wingM = featherMat(look.wing, look, lite);
  const tipM = featherMat(look.tip, look, lite);
  const beakM = look.metal
    ? new THREE.MeshPhysicalMaterial({ color: 0xfff2c0, metalness: 1, roughness: 0.15 })
    : new THREE.MeshPhysicalMaterial({ color: look.beak, roughness: 0.32, clearcoat: lite ? 0 : 0.8, clearcoatRoughness: 0.25 });
  const legM = new THREE.MeshStandardMaterial({ color: look.crystal ? 0xc9a7ff : 0xf0a070, roughness: 0.5 });
  const eyeM = new THREE.MeshPhysicalMaterial({ color: 0x120a06, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02 });
  const shineM = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const cheekM = new THREE.MeshStandardMaterial({ color: look.cheek, roughness: 0.8, transparent: true, opacity: 0.75 });

  // Body: a round egg, leaning forward like a perched bird. The chick is rounder.
  const body = sphere(0.5, bodyM, 48);
  body.scale.set(0.92, 1.02 + (stage === 'chick' ? -0.08 : 0), 0.96);
  body.position.set(0, 0.62, -0.02);
  body.rotation.x = 0.32;
  const belly = sphere(0.42, bellyM, 40);
  belly.scale.set(0.86, 0.96, 0.62);
  belly.position.set(0, 0.55, 0.2);
  belly.rotation.x = 0.3;
  // A soft neck joins head and body, so there's no seam between them.
  const neckFluff = sphere(0.34, bodyM, 32);
  neckFluff.scale.set(1, 0.8, 0.95);
  neckFluff.position.set(0, 0.98, 0.07);
  bird.add(body, belly, neckFluff);
  const shells = lite ? 8 : 18;
  furCoat(body, look.body, look, { shells });
  furCoat(belly, look.belly, look, { shells, len: FUR * 1.2 });
  furCoat(neckFluff, look.body, look, { shells });

  // Head, turned by its own group.
  const neck = new THREE.Group();
  neck.position.set(0, 1.0, 0.1);
  bird.add(neck);
  const head = new THREE.Group();
  neck.add(head);
  const R = look.head;
  const C = new THREE.Vector3(0, 0.16, 0.04);
  // a point on the skull's surface in the direction (x, y, z), pushed out by `out`
  const onHead = (x, y, z, out = 0) => new THREE.Vector3(x, y, z).normalize().multiplyScalar(R + out).add(C);
  const skull = sphere(R, bodyM, 48);
  skull.position.copy(C);
  head.add(skull);
  furCoat(skull, look.body, look, { shells, len: FUR * 0.8, density: 170 });

  // Eyes: big, glossy, with a highlight, a little to the sides.
  const eyes = [];
  for (const s of [-1, 1]) {
    const eye = new THREE.Group();
    eye.position.copy(onHead(s * 0.5, 0.18, 0.85, FUR * 0.8 - R * 0.06));
    eye.rotation.y = s * 0.52;
    const ball = sphere(look.head * 0.24, eyeM, 24);
    ball.scale.set(1, 1.12, 0.6);
    const shine = sphere(look.head * 0.06, shineM, 12);
    shine.position.set(-s * look.head * 0.04 + look.head * 0.03, look.head * 0.07, look.head * 0.1);
    const shine2 = sphere(look.head * 0.028, shineM, 8);
    shine2.position.set(look.head * -0.04, -look.head * 0.06, look.head * 0.11);
    eye.add(ball, shine, shine2);
    head.add(eye);
    eyes.push(eye);
    const cheek = sphere(look.head * 0.16, cheekM, 16);
    cheek.scale.set(1, 0.7, 0.35);
    cheek.position.copy(onHead(s * 0.62, -0.22, 0.72, FUR * 0.8 - R * 0.04));
    cheek.rotation.y = s * 0.75;
    head.add(cheek);
  }

  // Beak: a short upper and lower cone that open to chirp.
  const beak = new THREE.Group();
  beak.position.copy(onHead(0, -0.08, 1, FUR * 0.6 - R * 0.08));
  const upperGeo = new THREE.ConeGeometry(look.head * 0.24, look.head * 0.5, 20);
  upperGeo.rotateX(Math.PI / 2);
  upperGeo.scale(1, 0.62, 1);
  const upper = new THREE.Mesh(upperGeo, beakM);
  upper.position.set(0, 0.012, look.head * 0.16);
  const lowerPivot = new THREE.Group();
  const lowerGeo = new THREE.ConeGeometry(look.head * 0.15, look.head * 0.3, 20);
  lowerGeo.rotateX(Math.PI / 2);
  lowerGeo.scale(1, 0.5, 1);
  const lower = new THREE.Mesh(lowerGeo, beakM);
  lower.position.set(0, -0.022, look.head * 0.12);
  lowerPivot.add(lower);
  beak.add(upper, lowerPivot);
  head.add(beak);

  // A tuft of feathers on top (fluffier on the chick).
  const tuft = new THREE.Group();
  tuft.position.set(0, 0.16 + look.head * 0.95, 0.02);
  [-0.35, 0, 0.35].forEach((a, k) => {
    const f = blade(0.16 * look.fluff + (k === 1 ? 0.04 : 0), 0.05, k === 1 ? wingM : bodyM);
    f.rotation.set(Math.PI - 0.5, 0, a);
    tuft.add(f);
  });
  head.add(tuft);

  // Wings: a covert plus a fan of long flight feathers with darker tips,
  // hinged at the shoulder so they can flutter.
  const wings = [];
  for (const s of [-1, 1]) {
    const hinge = new THREE.Group();
    hinge.position.set(s * 0.4, 0.86, -0.02);
    const wing = new THREE.Group();
    wing.rotation.set(0.5, 0, s * 0.12);
    const covert = sphere(0.3 * look.wingSize, wingM, 32);
    covert.scale.set(0.24, 0.85, 0.62);
    covert.position.set(s * 0.02, -0.2 * look.wingSize, -0.02);
    wing.add(covert);
    furCoat(covert, look.wing, look, { shells: Math.ceil(shells / 2), len: FUR * 0.6 });
    const n = stage === 'chick' ? 3 : 5;
    for (let k = 0; k < n; k++) {
      const f = blade((0.5 + k * 0.04) * look.wingSize, 0.12 * look.wingSize, k % 2 ? tipM : wingM);
      f.position.set(s * 0.04, -0.12 * look.wingSize, -0.12 + k * 0.05);
      f.rotation.set(-0.25 - k * 0.1, s * 0.12, s * 0.04);
      wing.add(f);
    }
    hinge.add(wing);
    bird.add(hinge);
    wings.push({ hinge, wing, s });
  }

  // Tail: a fan of feathers pointing back and down.
  const tail = new THREE.Group();
  tail.position.set(0, 0.3, -0.38);
  tail.rotation.x = -0.95;
  const tn = stage === 'chick' ? 3 : 5;
  for (let k = 0; k < tn; k++) {
    const a = (k - (tn - 1) / 2) * 0.22;
    const f = blade(0.5 * look.tail, 0.11, k % 2 ? wingM : tipM);
    f.rotation.set(0, 0, a);
    f.position.x = a * 0.08;
    tail.add(f);
  }
  bird.add(tail);

  // Legs with three toes forward and one back, gripping the perch.
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.26, 10), legM);
    leg.position.set(s * 0.14, 0.13, 0.06);
    root.add(leg);
    for (const [a, len] of [
      [-0.45, 0.16],
      [0, 0.18],
      [0.45, 0.16],
      [Math.PI, 0.12],
    ]) {
      const toe = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, len, 4, 8), legM);
      toe.rotation.set(Math.PI / 2, 0, 0);
      const holder = new THREE.Group();
      holder.position.set(s * 0.14, 0.02, 0.06);
      holder.rotation.y = a;
      toe.position.z = len * 0.5;
      holder.add(toe);
      root.add(holder);
    }
  }

  // Lantern and Golden Canaries wear a tiny miner's hard hat with a lamp.
  let lampGlow = null;
  if (look.helmet) {
    const hat = new THREE.Group();
    hat.position.set(0, 0.16 + look.head * 0.62, 0.0);
    hat.rotation.x = -0.18;
    const hatM = new THREE.MeshPhysicalMaterial({ color: look.helmet, roughness: 0.3, metalness: look.metal ? 1 : 0.1, clearcoat: 1, clearcoatRoughness: 0.15 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(look.head * 0.78, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), hatM);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(look.head * 0.95, look.head * 0.95, 0.03, 32), hatM);
    brim.scale.z = 1.12;
    brim.position.z = 0.03;
    const ridge = new THREE.Mesh(new THREE.TorusGeometry(look.head * 0.78, 0.018, 8, 32, Math.PI), hatM);
    ridge.rotation.y = Math.PI / 2;
    const lampCase = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.06, 20), new THREE.MeshStandardMaterial({ color: 0x3b3f44, metalness: 0.8, roughness: 0.4 }));
    lampCase.rotation.x = Math.PI / 2;
    lampCase.position.set(0, look.head * 0.42, look.head * 0.66);
    lampGlow = new THREE.Mesh(new THREE.CircleGeometry(0.058, 20), new THREE.MeshBasicMaterial({ color: 0xfff2c0 }));
    lampGlow.position.set(0, look.head * 0.42, look.head * 0.66 + 0.032);
    hat.add(dome, brim, ridge, lampCase, lampGlow);
    if (look.gem) {
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), new THREE.MeshPhysicalMaterial({ color: look.gem, roughness: 0.05, clearcoat: 1, metalness: 0.2, flatShading: true }));
      gem.position.set(0, look.head * 0.7, look.head * 0.3);
      hat.add(gem);
    }
    head.add(hat);
    tuft.visible = false;
  }

  // The Crystal Canary wears a little gold crown set with blue gems.
  let crown = null;
  if (look.crown) {
    crown = new THREE.Group();
    crown.position.set(0, 0.16 + look.head * 0.9, 0.0);
    const gold = new THREE.MeshPhysicalMaterial({ color: 0xffc83a, metalness: 1, roughness: 0.2, clearcoat: 0.6 });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.07, 24, 1, true), gold);
    band.material.side = THREE.DoubleSide;
    crown.add(band);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.1, 8), gold);
      spike.position.set(Math.sin(a) * 0.15, 0.08, Math.cos(a) * 0.15);
      crown.add(spike);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.025, 0), new THREE.MeshPhysicalMaterial({ color: 0x5ad0ff, roughness: 0.04, clearcoat: 1, emissive: 0x1a6aa0, emissiveIntensity: 0.6, flatShading: true }));
      gem.position.set(Math.sin(a) * 0.16, 0.0, Math.cos(a) * 0.16);
      crown.add(gem);
    }
    head.add(crown);
    tuft.visible = false;
  }

  // Everything under root but the body: the legs and toes (tucked away in flight).
  const feet = root.children.filter((o) => o !== bird);
  // 'perch' (sitting), 'hover' (flapping on the spot) or 'glide' (wings spread, a few flaps now and then)
  let mode = 'perch';

  // ---- Life: breathing, bird-like head turns, blinks, flutters and chirps ----
  let nextLook = 0.8;
  let lookFrom = { x: 0, y: 0, z: 0 };
  let lookTo = { x: 0, y: 0, z: 0 };
  let lookAt = 0;
  let blinkAt = 1.5;
  let chirpAt = -10;
  let hopAt = -10;
  let flutterAt = 3;
  let now = 0;

  function update(t) {
    now = t;
    // breathing
    const br = 1 + Math.sin(t * 3.2) * 0.018;
    body.scale.set(0.92 * br, (1.02 + (stage === 'chick' ? -0.08 : 0)) * (1 + Math.sin(t * 3.2) * 0.01), 0.96 * br);
    // Birds move their heads in quick snaps, then hold still.
    if (t > nextLook) {
      lookFrom = { x: head.rotation.x, y: head.rotation.y, z: head.rotation.z };
      lookTo = { x: (Math.random() - 0.6) * 0.35, y: (Math.random() - 0.5) * 1.3, z: (Math.random() - 0.5) * 0.5 };
      lookAt = t;
      nextLook = t + 0.5 + Math.random() * 1.6;
    }
    const k = Math.min(1, (t - lookAt) / 0.12);
    const e = 1 - Math.pow(1 - k, 3);
    head.rotation.set(lookFrom.x + (lookTo.x - lookFrom.x) * e, lookFrom.y + (lookTo.y - lookFrom.y) * e, lookFrom.z + (lookTo.z - lookFrom.z) * e);
    // blink
    let lid = 1;
    if (t > blinkAt) {
      const b = (t - blinkAt) / 0.16;
      lid = b < 0.5 ? 1 - b * 1.8 : Math.min(1, 0.1 + (b - 0.5) * 1.8);
      if (b >= 1) blinkAt = t + 1.8 + Math.random() * 3;
    }
    eyes.forEach((eye) => (eye.scale.y = Math.max(0.1, lid)));
    // chirp: the beak opens twice, the head lifts
    const c = t - chirpAt;
    const open = c >= 0 && c < 0.5 ? Math.max(0, Math.sin(c * Math.PI * 4)) : 0;
    lowerPivot.rotation.x = open * 0.45;
    if (c >= 0 && c < 0.5) head.rotation.x -= open * 0.25;
    // flutter now and then (always during a hop)
    const h = t - hopAt;
    const hopping = h >= 0 && h < 0.55;
    if (t > flutterAt + 0.6) flutterAt = t + 3 + Math.random() * 5;
    const f = t - flutterAt;
    const flapping = hopping || (f >= 0 && f < 0.6);
    let flap = flapping ? Math.abs(Math.sin((hopping ? h : f) * 30)) * (hopping ? 0.9 : 0.55) : 0;
    if (mode === 'hover') {
      // quick, even wingbeats; the body rises a little on each downstroke
      const w = Math.sin(t * 16);
      flap = 0.75 + w * 0.65;
      bird.rotation.x = 0.3;
      bird.position.y = Math.cos(t * 16) * 0.05;
    } else if (mode === 'glide') {
      // wings held out, then a burst of beats every couple of seconds
      const g = t % 2.6;
      flap = g < 0.7 ? 0.75 + Math.sin(g * 18) * 0.6 : 1.25 + Math.sin(t * 2) * 0.06;
      bird.rotation.x = 0.18;
      bird.position.y = 0;
    }
    wings.forEach(({ hinge, s }) => (hinge.rotation.z = s * flap));
    if (mode !== 'perch') {
      head.rotation.y *= 0.35; // in flight it mostly looks where it's going
      tail.rotation.x = -1.25;
      if (lampGlow) lampGlow.material.color.setHSL(0.13, 1, 0.82 + Math.sin(t * 9) * 0.04);
      if (crown) crown.rotation.y = Math.sin(t * 0.8) * 0.08;
      return;
    }
    // hop: a little jump with a squash on landing
    if (hopping) {
      const p = h / 0.55;
      bird.position.y = Math.sin(p * Math.PI) * 0.35;
      root.scale.y = p > 0.9 ? 0.92 : 1;
    } else {
      bird.position.y = 0;
      root.scale.y = 1;
    }
    // tail bobs with each breath
    tail.rotation.x = -0.95 + Math.sin(t * 3.2 + 1) * 0.06 + (c >= 0 && c < 0.5 ? open * 0.15 : 0);
    if (lampGlow) lampGlow.material.color.setHSL(0.13, 1, 0.82 + Math.sin(t * 9) * 0.04);
    if (crown) crown.rotation.y = Math.sin(t * 0.8) * 0.08;
  }

  return {
    root,
    update,
    setMode(m) {
      mode = m;
      feet.forEach((o) => (o.visible = m === 'perch'));
      if (m === 'perch') bird.rotation.x = 0;
    },
    chirp() {
      chirpAt = now;
    },
    hop() {
      hopAt = now;
      chirpAt = now + 0.1;
    },
  };
}
