// Graphics settings that suit the phone, shared by every 3D scene.
//
// Phones differ a lot: a flagship draws the mine at full sharpness, a budget
// phone needs fewer pixels to stay at 60 fps. The game picks a starting tier
// from what the phone reports, then a governor watches real frame times and
// steps the sharpness down (or back up) so motion stays smooth. What the
// governor settles on is remembered, so the next visit starts right.
import * as THREE from 'three';

const KEY = 'minedoku.gfx.v2'; // v2: pixel budget (old remembered drops no longer apply)

let probed = null;
// The graphics chip's name, read once from a throwaway context.
function gpuName() {
  if (probed !== null) return probed;
  probed = '';
  try {
    const gl = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl');
    const ext = gl?.getExtension('WEBGL_debug_renderer_info');
    probed = String((ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) || gl?.getParameter(gl.RENDERER) || '');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {}
  return probed;
}

// Budget and older chips: Mali 4xx/T/G31-G57, Adreno 3xx-5xx and 60x-61x, PowerVR, software.
const LOW_GPU = /Mali-(4\d\d|T\d+|G(31|51|52|57))|Adreno \(TM\) ([3-5]\d\d|6[01]\d)\b|PowerVR|SwiftShader|llvmpipe|Software/i;

function saved() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || 'null');
  } catch {
    return null;
  }
}

// 'high' | 'mid' | 'low'
export function tier() {
  const mem = navigator.deviceMemory || 8;
  const cores = navigator.hardwareConcurrency || 8;
  const coarse = matchMedia?.('(pointer: coarse)').matches;
  if (LOW_GPU.test(gpuName()) || mem <= 2 || cores <= 4) return 'low';
  if (coarse && (mem <= 4 || cores <= 6)) return 'mid';
  return 'high';
}

const CAP = { high: 1.75, mid: 1.5, low: 1 };
// Most pixels a full-screen scene may draw per frame. A phone screen is small,
// so it gets its full sharpness; a tablet or laptop screen has 3-6x the area,
// and drawing it at the phone's density made it stutter, then the governor
// dropped it to a blurry floor (Hasan 2026-12-14: big screens low quality and
// stuck). Spreading a fixed budget over the screen keeps big screens smooth
// and evenly sharp from the first frame.
const BUDGET = { high: 2.6e6, mid: 1.7e6, low: 1.0e6 };
// How far the governor may go to keep motion smooth (Hasan: smooth beats sharp).
const FLOOR = { high: 1, mid: 0.85, low: 0.75 };

// Settings for a new renderer. Multisampling (antialias) is kept only where the
// chip has room for it; at phone pixel densities edges stay clean without it.
export function settings() {
  const t = tier();
  const device = window.devicePixelRatio || 1;
  const area = Math.max(1, (window.innerWidth || 390) * (window.innerHeight || 844));
  const cap = Math.max(0.75, Math.min(device, CAP[t], Math.sqrt(BUDGET[t] / area)));
  const remembered = saved()?.dpr;
  return {
    tier: t,
    antialias: t === 'high',
    maxDpr: cap,
    minDpr: Math.min(cap, FLOOR[t], cap * 0.85),
    dpr: remembered ? Math.max(Math.min(cap, FLOOR[t], cap * 0.85), Math.min(cap, remembered)) : cap,
    shadowSize: t === 'low' ? 512 : 1024,
    shadowType: t === 'high' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap,
  };
}

// A renderer with the phone's settings applied. Shader error checks are off:
// each one makes the browser wait for the shader to finish compiling, which
// froze the screen for a moment whenever a new 3D scene opened.
export function makeRenderer(canvas, { alpha = false, shadows = false } = {}) {
  const q = settings();
  // Lets the page drop costly see-through blurs over the 3D scene on weak phones.
  document.documentElement.classList.toggle('gfx-low', q.tier === 'low');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: q.antialias, alpha, powerPreference: 'high-performance' });
  renderer.debug.checkShaderErrors = false;
  renderer.setPixelRatio(q.dpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  if (shadows) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = q.shadowType;
  }
  return { renderer, q };
}

// Watches frame times and moves the pixel ratio a quarter step at a time:
// down after a run of slow frames, or back up (when a past visit had stepped
// down) after a run of fast ones.
// Call tick(now) once per frame; onChange runs after the ratio changes.
export function governor(renderer, q, onChange) {
  let dpr = q.dpr;
  let last = 0;
  let n = 0;
  let slow = 0;
  let fast = 0;
  let dropped = false; // once it has had to step down, it never climbs back (no see-sawing)
  const apply = (next) => {
    if (next === dpr) return;
    dpr = next;
    renderer.setPixelRatio(dpr);
    onChange?.();
    try {
      localStorage.setItem(KEY, JSON.stringify({ dpr }));
    } catch {}
  };
  return {
    // After a pause the first gap is not a real frame.
    reset() {
      last = 0;
      n = slow = fast = 0;
    },
    tick(now) {
      if (last) {
        const gap = now - last;
        if (gap > 250) {
          // the tab was busy or hidden: not the scene's fault
          last = now;
          return;
        }
        n++;
        if (gap > 21) slow++;
        else if (gap < 18) fast++;
        // Judged every 30 frames (half a second), so a slow phone is smooth
        // within a second or two of the first visit, not after several.
        if (n >= 30) {
          const floor = q.minDpr ?? 1;
          if (slow > 12 && dpr > floor) {
            dropped = true;
            apply(Math.max(floor, dpr - (slow > 22 ? 0.5 : 0.25)));
          } else if (!dropped && fast > 29 && dpr < q.maxDpr) apply(Math.min(q.maxDpr, dpr + 0.25));
          n = slow = fast = 0;
        }
      }
      last = now;
    },
  };
}

// Gets a scene's shaders ready without one long freeze. On its first frame
// three.js builds every shader the scene needs (including the shadow ones)
// and the browser waits for all of them at once: on a phone that can be a
// second or more of frozen screen. Here the scene is drawn one object at a
// time into a single corner pixel (the next real frame paints over it), one
// new shader per frame, so the screen keeps moving while they build.
// Hidden objects count too when hidden: true (shown just for their own draw).
export async function compileGently(renderer, scene, camera, { hidden = false } = {}) {
  const reps = new Map();
  const drawn = [];
  // Glassy (transmission) things make three.js draw the rest of the scene a
  // second time into a hidden image, with other shaders: keep them in every
  // draw so those shaders get built too.
  const glass = [];
  scene.traverse((o) => {
    if (!o.material) return;
    drawn.push(o);
    if (!hidden && !o.visible) return;
    if ([].concat(o.material).some((m) => m.transmission > 0)) glass.push(o);
    for (const m of [].concat(o.material)) {
      const key = `${m.uuid}:${o.isInstancedMesh ? 'i' : o.isSkinnedMesh ? 's' : o.isPoints ? 'p' : o.isLine ? 'l' : o.isSprite ? 'sp' : 'm'}:${o.castShadow ? 1 : 0}${o.receiveShadow ? 1 : 0}`;
      if (!reps.has(key)) reps.set(key, o);
    }
  });
  const frame = () => new Promise((r) => (document.hidden ? setTimeout(r, 16) : requestAnimationFrame(() => r())));
  const count = () => renderer.info.programs?.length ?? 0;
  const size = renderer.getSize(new THREE.Vector2());
  const scissor = new THREE.Vector4();
  for (const o of reps.values()) {
    const before = count();
    // Only this object (and the parents it hangs from) is drawn.
    const was = drawn.map((x) => x.visible);
    const up = [];
    for (const g of [o, ...glass]) for (let x = g; x && x !== scene; x = x.parent) up.push([x, x.visible]);
    drawn.forEach((x) => (x.visible = false));
    up.forEach(([x]) => (x.visible = true));
    // Drawn even if it is out of the camera's view right now (the camera may
    // not be in place yet): otherwise its shader is skipped here and built in
    // the first real frame, all at once, which is the freeze this avoids.
    const culled = o.frustumCulled;
    o.frustumCulled = false;
    const autoClear = renderer.autoClear;
    const test = renderer.getScissorTest();
    renderer.getScissor(scissor);
    try {
      renderer.autoClear = false;
      renderer.setScissorTest(true);
      renderer.setScissor(0, size.y - 1, 1, 1);
      renderer.render(scene, camera);
    } catch {
    } finally {
      renderer.setScissor(scissor);
      renderer.setScissorTest(test);
      renderer.autoClear = autoClear;
      o.frustumCulled = culled;
      for (let k = up.length - 1; k >= 0; k--) up[k][0].visible = up[k][1];
      drawn.forEach((x, k) => (x.visible = was[k]));
    }
    if (count() !== before) await frame();
  }
}
