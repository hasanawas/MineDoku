// The miner's real face: a 3D head scan ("Infinite" by Lee Perry-Smith,
// CC BY 3.0, see src/assets/miner/CREDITS.md), packed into a small binary.
// The scan was taken with closed eyes, so open eyes are drawn onto the lids
// as a projected decal (fading it out is a natural blink), and a short beard
// is tinted onto the jaw.
//
// preloadScanHead() fetches the data during the loading screen; after it
// resolves, scanHead() builds the head synchronously. Until then (or if it
// fails) scanHead() returns null and the rig keeps its sculpted head.
import * as THREE from 'three';

const BASE = new URL('../assets/miner/', import.meta.url);
let data = null;
let loading = null;

function loadImage(name) {
  const img = new Image();
  img.decoding = 'async';
  img.src = new URL(name, BASE).href;
  return img.decode().then(() => img);
}

export function preloadScanHead() {
  if (!loading) {
    loading = Promise.all([fetch(new URL('head.bin', BASE)).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status))), loadImage('head-color.jpg'), loadImage('head-normal.jpg')])
      .then(([buf, color, normal]) => {
        data = { geometry: unpack(buf), color, normal };
      })
      .catch(() => {});
  }
  return loading;
}

function unpack(buf) {
  const [n, ni] = new Uint32Array(buf, 0, 2);
  let o = 8;
  const idx = new Uint16Array(buf, o, ni);
  o += ni * 2;
  const pos = new Int16Array(buf, o, n * 3);
  o += n * 6;
  const uv = new Uint16Array(buf, o, n * 2);
  o += n * 4;
  const nor = new Int8Array(buf, o, n * 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(Float32Array.from(pos, (v) => (v / 32767) * 4.3), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(Float32Array.from(nor, (v) => v / 127), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(Float32Array.from(uv, (v) => v / 65535), 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}

// Eye centres on the closed lids, in scan units.
const EYES = [
  [-0.627, 1.668],
  [0.335, 1.658],
];
const EW = 0.25;
const EH = 0.135;
const EDY = 0.02;

function eyeTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const x = c.getContext('2d');
  const cx = 128, cy = 64, w = 118, h = 44;
  const upper = () => {
    x.moveTo(cx - w, cy + 4);
    x.bezierCurveTo(cx - w * 0.55, cy - h * 1.25, cx + w * 0.45, cy - h * 1.3, cx + w, cy - 2);
  };
  x.save();
  x.beginPath();
  upper();
  x.bezierCurveTo(cx + w * 0.5, cy + h * 0.95, cx - w * 0.5, cy + h * 0.95, cx - w, cy + 4);
  x.closePath();
  x.clip();
  const sc = x.createRadialGradient(cx, cy, 10, cx, cy, w);
  sc.addColorStop(0, '#eae1d6');
  sc.addColorStop(0.7, '#d6c6b6');
  sc.addColorStop(1, '#a3826f');
  x.fillStyle = sc;
  x.fillRect(0, 0, 256, 128);
  const ix = cx, iy = cy - 2, r = 41;
  const ir = x.createRadialGradient(ix, iy, 4, ix, iy, r);
  ir.addColorStop(0, '#2a1d12');
  ir.addColorStop(0.35, '#6e5032');
  ir.addColorStop(0.8, '#4a3420');
  ir.addColorStop(1, '#22170e');
  x.fillStyle = ir;
  x.beginPath();
  x.arc(ix, iy, r, 0, 7);
  x.fill();
  x.fillStyle = '#0c0806';
  x.beginPath();
  x.arc(ix, iy, 14, 0, 7);
  x.fill();
  x.fillStyle = 'rgba(255,250,240,0.9)';
  x.beginPath();
  x.arc(ix + 12, iy - 12, 6, 0, 7);
  x.fill();
  // the upper lid's shadow on the eye
  const sh = x.createLinearGradient(0, cy - h, 0, cy);
  sh.addColorStop(0, 'rgba(40,22,14,0.55)');
  sh.addColorStop(1, 'rgba(40,22,14,0)');
  x.fillStyle = sh;
  x.fillRect(0, 0, 256, 128);
  x.restore();
  x.strokeStyle = 'rgba(30,19,13,0.9)';
  x.lineWidth = 9;
  x.lineCap = 'round';
  x.beginPath();
  upper();
  x.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function scanHead() {
  if (!data) return null;
  const g = data.geometry;
  const P = g.attributes.position;
  const group = new THREE.Group();
  const map = new THREE.Texture(data.color);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  map.needsUpdate = true;
  const normalMap = new THREE.Texture(data.normal);
  normalMap.needsUpdate = true;
  const skin = new THREE.MeshStandardMaterial({ map, normalMap, roughness: 0.62, metalness: 0 });
  // Short, trimmed beard: darken the jaw, chin and upper lip with fine
  // stubble noise, leaving the lips and cheeks clear.
  skin.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vScan;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvScan = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vScan;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        {
          vec3 s = vScan;
          float fx = s.x + 0.17;
          float jaw = (1.0 - smoothstep(0.55, 0.95, s.y)) * smoothstep(-0.9, -0.5, s.y) * smoothstep(-0.6, 0.6, s.z);
          float sideburn = (1.0 - smoothstep(1.0, 1.35, s.y)) * smoothstep(1.1, 1.5, abs(fx)) * smoothstep(-0.3, 0.4, s.z) * step(s.y, 1.35);
          float lips = (1.0 - smoothstep(0.35, 0.55, abs(fx))) * (1.0 - smoothstep(0.08, 0.18, abs(s.y - 0.36))) * step(1.7, s.z);
          float mask = clamp(max(jaw, sideburn) - lips, 0.0, 1.0);
          float n = fract(sin(dot(floor(s * 90.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
          vec3 hair = vec3(0.16, 0.11, 0.075) * (0.7 + 0.6 * n);
          diffuseColor.rgb = mix(diffuseColor.rgb, hair, mask * 0.78);
          // close-cropped hair under the hat
          float ear = smoothstep(1.55, 1.75, abs(fx)) * step(s.y, 2.1);
          float scalp = max(smoothstep(2.55, 2.85, s.y), smoothstep(0.05, 0.45, s.y) * (1.0 - smoothstep(-0.6, 0.1, s.z)));
          scalp = clamp(scalp - ear, 0.0, 1.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, hair * 0.9, scalp * 0.85);
        }`,
      );
  };
  const face = new THREE.Mesh(g, skin);
  face.castShadow = true;
  group.add(face);

  // Open eyes over the closed lids.
  const eyeTex = eyeTexture();
  const eyeMat = new THREE.MeshStandardMaterial({ map: eyeTex, transparent: true, roughness: 0.22, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false });
  eyeMat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nif (vMapUv.x < 0.0 || vMapUv.x > 1.0 || vMapUv.y < 0.0 || vMapUv.y > 1.0) discard;');
  };
  const I = g.index.array;
  EYES.forEach(([ex, ey], k) => {
    const inside = (i) => P.getZ(i) > 1.58 && ((P.getX(i) - ex) / (EW * 1.3)) ** 2 + ((P.getY(i) - ey - EDY) / (EH * 1.3)) ** 2 < 1;
    const sel = [];
    for (let t = 0; t < I.length; t += 3) if (inside(I[t]) || inside(I[t + 1]) || inside(I[t + 2])) sel.push(I[t], I[t + 1], I[t + 2]);
    const used = [...new Set(sel)];
    const remap = new Map(used.map((v, i) => [v, i]));
    const pos = new Float32Array(used.length * 3);
    const nor = new Float32Array(used.length * 3);
    const uv = new Float32Array(used.length * 2);
    const flip = k === 1 ? -1 : 1; // mirrored, so both inner corners match
    used.forEach((v, i) => {
      pos.set([P.getX(v), P.getY(v), P.getZ(v)], i * 3);
      nor.set([g.attributes.normal.getX(v), g.attributes.normal.getY(v), g.attributes.normal.getZ(v)], i * 3);
      uv[i * 2] = 0.5 + (flip * (P.getX(v) - ex)) / (2 * EW);
      uv[i * 2 + 1] = 0.5 + (P.getY(v) - ey - EDY) / (2 * EH);
    });
    const dg = new THREE.BufferGeometry();
    dg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    dg.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    dg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    dg.setIndex(sel.map((v) => remap.get(v)));
    group.add(new THREE.Mesh(dg, eyeMat));
  });

  // Fit to the rig: about 26 cm from chin to crown, centred, crown under the hat.
  const s = 0.058;
  group.scale.setScalar(s);
  group.position.set(0.085 * s, 0.236 - 3.97 * s, -0.018);
  return {
    head: group,
    setBlink(v) {
      eyeMat.opacity = 1 - Math.min(1, v * 1.3);
    },
  };
}
