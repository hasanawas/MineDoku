// Realistic cut gemstones and precious metals for the treasure pictures.
// Every stone is built facet by facet (table, star, kite and girdle facets on
// the crown, mains and lower girdle facets on the pavilion), then bent into its
// cut's outline: round, oval, cushion, pear or princess. The emerald gets a
// stepped emerald cut. Rendered once to src/assets/art by scripts/render-art.cjs.
import * as THREE from 'three';
import { RoundedBoxGeometry } from '../vendor/three/RoundedBoxGeometry.js';

// Outlines: map a point on a unit circle to the cut's girdle shape.
const OUTLINES = {
  round: (x, z) => [x, z],
  oval: (x, z) => [x * 1.32, z * 0.95],
  cushion: (x, z) => {
    // A rounded square: push points out towards the corners.
    const a = Math.atan2(z, x);
    const r = Math.hypot(x, z);
    const p = 4;
    const k = 1 / Math.pow(Math.pow(Math.abs(Math.cos(a)), p) + Math.pow(Math.abs(Math.sin(a)), p), 1 / p);
    return [Math.cos(a) * r * k * 0.92, Math.sin(a) * r * k * 0.92];
  },
  princess: (x, z) => {
    const a = Math.atan2(z, x);
    const r = Math.hypot(x, z);
    const k = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
    return [Math.cos(a) * r * k * 0.86, Math.sin(a) * r * k * 0.86];
  },
  pear: (x, z) => {
    // Round at one end, drawn to a point at the other.
    const t = (x + 1) / 2; // 0 at the round end, 1 at the tip
    const pinch = 1 - Math.pow(Math.max(0, t - 0.35) / 0.65, 1.6) * 0.92;
    return [x * 1.38 + 0.25, z * pinch];
  },
};

// A faceted stone. N is the number of facet sectors (8 for most cuts).
export function cutGeometry(outline = 'round', { N = 8, table = 0.53, crown = 0.34, pavilion = 0.86 } = {}) {
  const shape = OUTLINES[outline];
  const tris = [];
  const ring = (r, y, off = 0) =>
    Array.from({ length: N }, (_, k) => {
      const a = ((k + off) / N) * Math.PI * 2 + (outline === 'princess' ? Math.PI / N : 0);
      const [x, z] = shape(Math.cos(a) * r, Math.sin(a) * r);
      return new THREE.Vector3(x, y, z);
    });
  const gH = 0.03;
  const tableR = ring(table, crown);
  const mid = ring(0.8, crown * 0.45, 0.5);
  const gTop = ring(1, gH);
  const gTopH = ring(1, gH, 0.5);
  const gBot = ring(1, -gH);
  const gBotH = ring(1, -gH, 0.5);
  const pMid = ring(0.42, -pavilion * 0.58, 0.5);
  const [cx, cz] = shape(0, 0);
  const top = new THREE.Vector3(cx, crown, cz);
  const cul = new THREE.Vector3(cx, -pavilion, cz);
  const T = (a, b, c) => tris.push(a, b, c);
  for (let k = 0; k < N; k++) {
    const n = (k + 1) % N;
    T(top, tableR[n], tableR[k]);
    T(tableR[k], tableR[n], mid[k]);
    T(tableR[k], mid[k], gTop[k]);
    T(mid[k], tableR[n], gTop[n]);
    T(mid[k], gTopH[k], gTop[k]);
    T(mid[k], gTop[n], gTopH[k]);
    T(gTop[k], gTopH[k], gBotH[k]);
    T(gTop[k], gBotH[k], gBot[k]);
    T(gTopH[k], gTop[n], gBot[n]);
    T(gTopH[k], gBot[n], gBotH[k]);
    T(gBot[k], gBotH[k], pMid[k]);
    T(gBotH[k], gBot[n], pMid[k]);
    T(gBot[k], pMid[k], cul);
    T(pMid[k], gBot[n], cul);
  }
  const g = new THREE.BufferGeometry().setFromPoints(tris);
  g.computeVertexNormals();
  return g;
}

// An emerald cut: a long octagon with three rows of steps on the crown and
// pavilion, the way emeralds are cut to show off their colour.
export function emeraldStepGeometry() {
  const L = 1.25;
  const W = 0.85;
  const C = 0.3; // corner cut
  const oct = (s, y) => {
    const l = L * s;
    const w = W * s;
    const c = C * s;
    return [
      [l - c, w], [-l + c, w], [-l, w - c], [-l, -w + c], [-l + c, -w], [l - c, -w], [l, -w + c], [l, w - c],
    ].map(([x, z]) => new THREE.Vector3(x, y, z));
  };
  const rows = [
    oct(0.62, 0.32), // table
    oct(0.76, 0.24),
    oct(0.9, 0.13),
    oct(1, 0.03),
    oct(1, -0.03),
    oct(0.8, -0.28),
    oct(0.55, -0.5),
    oct(0.28, -0.66),
  ];
  const tris = [];
  const T = (a, b, c) => tris.push(a, b, c);
  const t0 = rows[0];
  for (let k = 1; k < 7; k++) T(t0[0], t0[k + 1], t0[k]);
  for (let r = 0; r < rows.length - 1; r++) {
    const a = rows[r];
    const b = rows[r + 1];
    for (let k = 0; k < 8; k++) {
      const n = (k + 1) % 8;
      T(a[k], a[n], b[n]);
      T(a[k], b[n], b[k]);
    }
  }
  // The keel at the bottom.
  const last = rows[rows.length - 1];
  const keel = new THREE.Vector3(0, -0.72, 0);
  for (let k = 0; k < 8; k++) T(last[k], last[(k + 1) % 8], keel);
  const g = new THREE.BufferGeometry().setFromPoints(tris);
  g.computeVertexNormals();
  return g;
}

// Stones: the cut, the body colour and the refractive index.
export const STONES = {
  diamond: { cut: 'round', color: 0xffffff, deep: 0xdfefff, fire: 1, ior: 2.42, N: 8 },
  ruby: { cut: 'oval', color: 0xf0102e, deep: 0x9c0624, fire: 0.25, ior: 1.77, N: 8 },
  sapphire: { cut: 'cushion', color: 0x1f4dff, deep: 0x0a1f9e, fire: 0.25, ior: 1.77, N: 8 },
  emerald: { cut: 'step', color: 0x0fc060, deep: 0x05663a, fire: 0.1, ior: 1.58 },
  garnet: { cut: 'pear', color: 0x7d0b3e, deep: 0x3e0420, fire: 0.2, ior: 1.75, N: 8 },
  topaz: { cut: 'princess', color: 0xff8a10, deep: 0xc95a00, fire: 0.3, ior: 1.62, N: 8 },
};

// How the stones are drawn: the facets are flat, and each one bends the view
// into a studio of bright softboxes (a refraction cube map), so every facet
// flashes light or goes dark, tinted by the stone's colour. A reflection layer
// on top adds the white glints. The diamond splits its light into red, green
// and blue at slightly different angles, which gives it rainbow fire.
// The cube maps are filled in by the renderer (see gemEnv in src/three/art.js).
function layer(geo, material, kind) {
  material.userData.gem = kind;
  return new THREE.Mesh(geo, material);
}

export function stone(kind) {
  const s = STONES[kind];
  const geo = s.cut === 'step' ? emeraldStepGeometry() : cutGeometry(s.cut, { N: s.N, crown: s.cut === 'princess' ? 0.28 : 0.34 });
  const m = new THREE.Group();
  const ratio = 1 / s.ior;
  if (kind === 'diamond') {
    [[[0.95, 0.06, 0.06], 0], [[0.06, 0.95, 0.06], 0.03], [[0.08, 0.1, 1.05], 0.06]].forEach(([c, d], i) => {
      const l = layer(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(...c), refractionRatio: ratio + d, blending: i ? THREE.AdditiveBlending : THREE.NormalBlending, transparent: !!i, depthWrite: !i, toneMapped: false }), 'refract');
      l.renderOrder = i;
      m.add(l);
    });
  } else {
    m.add(layer(geo, new THREE.MeshBasicMaterial({ color: s.color, refractionRatio: ratio, toneMapped: false }), 'refract'));
  }
  const shine = layer(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }), 'reflect');
  shine.renderOrder = 5;
  m.add(shine);
  // Crisp polished facet edges, the finish that makes the platinum bar look
  // minted: a faint bright line where two facets meet.
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 12), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false }));
  edges.renderOrder = 6;
  m.add(edges);
  const g = new THREE.Group();
  g.add(m);
  g.userData.artScale = s.cut === 'pear' ? 1.45 : 1.3;
  // Three-quarter view from above, so the table and crown facets show.
  m.rotation.set(0.95, s.cut === 'pear' ? 0.5 : s.cut === 'oval' ? 0.35 : 0.3, -0.12);
  return g;
}

// Precious metals ---------------------------------------------------------------

// A stamped assay mark drawn on a canvas, used as a bump map so it reads as
// pressed into the metal.
function stampTexture(lines) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#fff';
  x.fillRect(0, 0, 512, 256);
  x.strokeStyle = '#333';
  x.lineWidth = 10;
  x.strokeRect(40, 30, 432, 196);
  x.fillStyle = '#222';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  lines.forEach(([text, size, y]) => {
    x.font = `700 ${size}px Georgia, serif`;
    x.fillText(text, 256, y);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

// Platinum: a minted bar with an assay stamp, bright white-grey and very polished.
export function platinum() {
  const g = new THREE.Group();
  const stamp = stampTexture([
    ['Pt', 120, 104],
    ['999.5', 54, 186],
  ]);
  const metal = new THREE.MeshPhysicalMaterial({ color: 0xe6dcff, metalness: 1, roughness: 0.12, clearcoat: 0.6, clearcoatRoughness: 0.08, envMapIntensity: 1.8 });
  const face = metal.clone();
  if (stamp) {
    face.bumpMap = stamp;
    face.bumpScale = -2.5;
    face.color = new THREE.Color(0xd8ccfa); // platinum: a pearly lavender sheen, so it never looks like silver
  }
  const geo = new RoundedBoxGeometry(2, 1.05, 0.24, 4, 0.08);
  const bar = new THREE.Mesh(geo, metal);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.9), face);
  plate.position.z = 0.121;
  bar.add(plate);
  bar.rotation.set(-0.5, 0.42, 0.1);
  g.add(bar);
  return g;
}

// Silver (2026-12-15, Hasan: bring every treasure up to the platinum bar): a
// minted ingot with soft bevelled edges, a stamped assay mark on top and a
// polished clearcoat, cool and bright so it never looks like platinum.
export function silverBar() {
  const g = new THREE.Group();
  const stamp = stampTexture([
    ['Ag', 120, 104],
    ['999.9', 54, 186],
  ]);
  const metal = new THREE.MeshPhysicalMaterial({ color: 0xdfe8f4, metalness: 1, roughness: 0.14, clearcoat: 0.7, clearcoatRoughness: 0.06, envMapIntensity: 1.9 });
  // A cast bar: the top narrower than the base, every edge rounded.
  const w = 1.9, d = 0.95, top = 0.78, h = 0.42;
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, -d / 2);
  shape.lineTo(w / 2, -d / 2);
  shape.lineTo(w / 2, d / 2);
  shape.lineTo(-w / 2, d / 2);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.07, bevelSegments: 5, curveSegments: 8 });
  // taper the top towards the middle
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    const t = Math.min(1, Math.max(0, z / h));
    const k = 1 - (1 - top) * t;
    pos.setX(i, pos.getX(i) * k);
    pos.setY(i, pos.getY(i) * (1 - (1 - top) * 0.6 * t));
  }
  geo.computeVertexNormals();
  geo.center();
  const bar = new THREE.Mesh(geo, metal);
  if (stamp) {
    const face = metal.clone();
    face.bumpMap = stamp;
    face.bumpScale = -2.5;
    face.color = new THREE.Color(0xd2deee);
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(w * top * 0.86, d * top * 0.8), face);
    plate.position.z = h / 2 + 0.071;
    bar.add(plate);
  }
  bar.rotation.set(-0.95, 0.1, 0.3);
  g.add(bar);
  return g;
}

// A black room with a few bright softboxes: stones reflect crisp white
// flashes instead of a grey wash, the way jewellers photograph them.
export function softboxRoom(base = 0.02, gain = 1) {
  const room = new THREE.Scene();
  room.background = new THREE.Color(base, base, base);
  // Soft-edged lights, so each facet shows a smooth flash and the facet
  // edges stay the sharpest lines in the stone.
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x2 = c.getContext('2d');
  const grad = x2.createRadialGradient(32, 32, 4, 32, 32, 32);
  grad.addColorStop(0, '#fff');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.7)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  x2.fillStyle = grad;
  x2.fillRect(0, 0, 64, 64);
  const soft = new THREE.CanvasTexture(c);
  const panel = (w, h, x, y, z, k = 1) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: soft, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: new THREE.Color(k * gain, k * gain, k * gain * 0.96) }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    room.add(m);
  };
  panel(5, 1.6, 0, 8, -5, 5);
  panel(1.4, 5, -7, 3, 2, 4);
  panel(1.4, 5, 7, 2, -2, 3);
  panel(3, 0.8, 4, 6, 3, 3);
  panel(0.8, 0.8, -3, 7, 4, 7);
  panel(0.8, 2.5, 5, -1, 6, 2);
  panel(0.6, 0.6, 1.5, 4, 7, 6);
  // A scatter of smaller lights all round, so every facet catches something.
  let seed = 11;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 40; i++) {
    const u = r() * 2 - 1;
    const a = r() * Math.PI * 2;
    const d = 8;
    const k = Math.sqrt(1 - u * u);
    panel(2 + r() * 3, 2 + r() * 3, Math.cos(a) * k * d, u * d, Math.sin(a) * k * d, 0.6 + r() * 2.6);
  }
  return room;
}

// Cube maps of the softbox room, one to refract and one to reflect. The cut
// stones need them to sparkle; call applyGemEnv on anything holding stones.
// later: an array to push the drawing into instead of drawing now (the loading
// screen keeps graphics-chip work until it rests still).
export function gemCubes(renderer, later = null) {
  const cubes = {};
  for (const kind of ['refract', 'reflect']) {
    const rt = new THREE.WebGLCubeRenderTarget(512);
    const draw = () => new THREE.CubeCamera(0.1, 100, rt).update(renderer, softboxRoom(kind === 'refract' ? 0.1 : 0, kind === 'refract' ? 0.8 : 1));
    if (later) later.push(draw);
    else draw();
    rt.texture.mapping = kind === 'refract' ? THREE.CubeRefractionMapping : THREE.CubeReflectionMapping;
    cubes[kind] = rt;
  }
  return { refract: cubes.refract.texture, reflect: cubes.reflect.texture, dispose: () => Object.values(cubes).forEach((rt) => rt.dispose()) };
}

export function applyGemEnv(root, cubes) {
  root.traverse((o) => [].concat(o.material || []).forEach((m) => {
    if (m.userData.gem) {
      m.envMap = cubes[m.userData.gem];
      m.needsUpdate = true;
    }
  }));
}
