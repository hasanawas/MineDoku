// Graphics settings that suit the phone, shared by every 3D scene.
//
// Phones differ a lot: a flagship draws the mine at full sharpness, a budget
// phone needs fewer pixels to stay at 60 fps. The game picks a starting tier
// from what the phone reports, then a governor watches real frame times and
// steps the sharpness down (or back up) so motion stays smooth. What the
// governor settles on is remembered, so the next visit starts right.
import * as THREE from 'three';

const KEY = 'minedoku.gfx.v1';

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

const CAP = { high: 1.75, mid: 1.5, low: 1.25 };

// Settings for a new renderer. Multisampling (antialias) is kept only where the
// chip has room for it; at phone pixel densities edges stay clean without it.
export function settings() {
  const t = tier();
  const device = window.devicePixelRatio || 1;
  const cap = Math.min(device, CAP[t]);
  const remembered = saved()?.dpr;
  return {
    tier: t,
    antialias: t === 'high',
    maxDpr: cap,
    dpr: remembered ? Math.max(1, Math.min(cap, remembered)) : cap,
    shadowSize: t === 'low' ? 512 : 1024,
    shadowType: t === 'high' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap,
  };
}

// A renderer with the phone's settings applied. Shader error checks are off:
// each one makes the browser wait for the shader to finish compiling, which
// froze the screen for a moment whenever a new 3D scene opened.
export function makeRenderer(canvas, { alpha = false, shadows = false } = {}) {
  const q = settings();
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
        if (n >= 40) {
          if (slow > 16 && dpr > 1) {
            dropped = true;
            apply(Math.max(1, dpr - 0.25));
          } else if (!dropped && fast > 38 && dpr < q.maxDpr) apply(Math.min(q.maxDpr, dpr + 0.25));
          n = slow = fast = 0;
        }
      }
      last = now;
    },
  };
}
