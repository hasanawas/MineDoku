// A natural rock tunnel for the landing mine: one continuous shell swept along
// the track, shaped by layered noise into bulges, ledges and rock strata, and
// coloured per vertex with the layer's rock, damp dark patches and thin ore
// veins. Replaces the old ring of separate boulders, which read as low-poly.
import * as THREE from 'three';

// ---- 3D value noise -------------------------------------------------------
function hash3(x, y, z) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
export function noise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = fade(x - xi), yf = fade(y - yi), zf = fade(z - zi);
  const l = (a, b, t) => a + (b - a) * t;
  const c = (dx, dy, dz) => hash3(xi + dx, yi + dy, zi + dz);
  return l(
    l(l(c(0, 0, 0), c(1, 0, 0), xf), l(c(0, 1, 0), c(1, 1, 0), xf), yf),
    l(l(c(0, 0, 1), c(1, 0, 1), xf), l(c(0, 1, 1), c(1, 1, 1), xf), yf),
    zf,
  ) * 2 - 1;
}
export function fbm(x, y, z, octaves = 4) {
  let sum = 0, amp = 0.5, f = 1;
  for (let o = 0; o < octaves; o++) {
    sum += amp * noise3(x * f, y * f, z * f);
    f *= 2.03;
    amp *= 0.5;
  }
  return sum;
}

// A tileable greyscale rock detail map (cracks, grain, pits) used as both
// colour modulation and bump, so the shell has surface detail up close.
let detailCanvas = null;
function detailMap() {
  if (!detailCanvas) {
    const S = 256;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d');
    const img = g.createImageData(S, S);
    const per = (x, y, p) => {
      // periodic fbm so the map tiles
      const a = (x / S) * Math.PI * 2, b = (y / S) * Math.PI * 2;
      return fbm(Math.cos(a) * p, Math.sin(a) * p, Math.cos(b) * p + Math.sin(b) * p * 0.7 + 11, 5);
    };
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const n = per(x, y, 2.2);
        const ridge = 1 - Math.abs(per(x + 37, y + 91, 3.1)); // crack lines
        let v = 150 + n * 80 + (ridge > 0.972 ? -(ridge - 0.972) * 1800 : 0);
        v += (hash3(x, y, 7) - 0.5) * 26; // grain
        v = Math.max(20, Math.min(235, v));
        const i = (y * S + x) * 4;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
    g.putImageData(img, 0, 0);
    detailCanvas = c;
  }
  const t = new THREE.CanvasTexture(detailCanvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

// One point on the tunnel shell at angle a (0 = right wall, PI/2 = roof).
// Also used to set gems and props flush into the rock.
export function shellPoint(p, side, a, inset = 0) {
  const cx = Math.cos(a), sy = Math.sin(a);
  // Rough world-ish coordinates for noise, so the rock doesn't repeat.
  const nx = p.x * 0.35 + cx * 1.4, ny = sy * 1.4 + p.y * 0.35, nz = p.z * 0.35;
  const big = fbm(nx * 0.55, ny * 0.55, nz * 0.55, 3);
  const mid = fbm(nx * 1.6 + 5, ny * 1.6, nz * 1.6, 4);
  // Strata: soft ledges stepping with height, wobbling along the tunnel.
  const h = sy * 3.4 + p.y + big * 0.8;
  const band = Math.sin(h * 4.2 + mid * 1.5);
  const ledge = Math.max(0, band) ** 6 * 0.18;
  // Blasted rock: sharp ridges and flat faces rather than smooth blobs.
  const sharp = 1 - Math.abs(noise3(nx * 2.6 + 9, ny * 2.6, nz * 2.6));
  const R = 1 + big * 0.2 + mid * 0.09 + sharp * sharp * 0.06 + ledge - inset;
  const rx = 3.95 * R, ry = 3.35 * R;
  return {
    x: p.x + side.x * cx * rx,
    y: p.y + 0.55 + sy * ry,
    z: p.z + side.z * cx * rx,
    big, mid, band, cx, sy, nx, ny, nz,
  };
}

// trackFrame(t) -> {p, side}; rock(t) -> hex colour of the layer at t.
export function buildTunnel({ trackFrame, tStart, tEnd, rock, rowsPerUnit = 12, around = 84 }) {
  const rows = Math.ceil((tEnd - tStart) * rowsPerUnit) + 1;
  const cols = around + 1;
  const pos = new Float32Array(rows * cols * 3);
  const col = new Float32Array(rows * cols * 3);
  const uv = new Float32Array(rows * cols * 2);
  const base = new THREE.Color();
  const c = new THREE.Color();
  const damp = new THREE.Color(0x15100c);
  const vein = new THREE.Color(0xc89a4a);
  const rust = new THREE.Color(0x7a3e1c);
  const pale = new THREE.Color(0xb9ab98);
  let i = 0;
  for (let r = 0; r < rows; r++) {
    const t = tStart + r / rowsPerUnit;
    const { p, side } = trackFrame(t);
    base.setHex(rock(t));
    for (let k = 0; k < cols; k++) {
      // Angle runs right wall -> roof -> left wall -> under the floor, closed.
      const a = -Math.PI / 2 + (k / around) * Math.PI * 2;
      const { x, y, z, big, mid, band, cx, sy, nx, ny, nz } = shellPoint(p, side, a);
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;
      // Colour: layer rock, lighter strata bands, damp darkness low down and in
      // hollows, thin ore veins and rust stains.
      c.copy(base).offsetHSL(0, 0, mid * 0.05 + band * 0.025);
      if (band > 0.75) c.lerp(pale, (band - 0.75) * 0.5);
      const hollow = Math.max(0, -big) * 0.9 + Math.max(0, -sy - 0.1) * 0.6;
      c.lerp(damp, Math.min(0.65, hollow));
      const v = Math.abs(fbm(nx * 1.1 + 31, ny * 2.4, nz * 1.1, 3));
      if (v < 0.035 && sy > -0.3) c.lerp(vein, (1 - v / 0.035) * 0.75);
      const st = fbm(nx * 0.9 + 70, ny * 0.5, nz * 0.9, 2);
      if (st > 0.28) c.lerp(rust, Math.min(0.45, (st - 0.28) * 2));
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
      uv[i * 2] = (k / around) * 11;
      uv[i * 2 + 1] = t * 2.6;
      i++;
    }
  }
  const idx = [];
  for (let r = 0; r < rows - 1; r++)
    for (let k = 0; k < around; k++) {
      const a = r * cols + k;
      // wound so the faces point inward
      idx.push(a, a + 1, a + cols, a + 1, a + cols + 1, a + cols);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const map = detailMap();
  map.colorSpace = THREE.SRGBColorSpace;
  const bump = detailMap();
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map,
    bumpMap: bump,
    bumpScale: 2.2,
    roughness: 0.82,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  // A damp sheen: smoother where the rock is darker, so lamp light catches wet
  // patches instead of the whole wall looking like plastic.
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>',
      '#include <roughnessmap_fragment>\n roughnessFactor = mix(0.42, 0.92, smoothstep(0.03, 0.22, dot(vColor.rgb, vec3(0.33))));',
    );
  };
  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  return { mesh, dispose: () => (geo.dispose(), material.dispose(), map.dispose(), bump.dispose()) };
}
