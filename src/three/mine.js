// The 3D mine: a rail line that winds down through the underground, with one
// station for every level. The miner sits in his cart at the player's current
// level. Earlier stations are cleared, later ones are boarded up.
//
// createMine(canvas, options) returns a small controller:
//   focus(level)      glide the camera to a station
//   rideTo(level)     roll the cart to the next station and blast it open
//   dispose()
import * as THREE from 'three';
import { RoomEnvironment } from '../vendor/three/RoomEnvironment.js';
import { makeMiner } from './miner-rig.js';
import { makeCanary } from './canary.js';
import { mergeStatic } from './merge.js';
import { makeFlyingCanary } from './canary-flight.js';
import { buildTunnel, shellPoint } from './tunnel.js';
import { makeRenderer, governor, compileGently } from './quality.js';
import { rockTexture, gravelTexture, timberTexture } from './textures.js';
import { ancientChest, pharaohMask, dragonEgg, mountainCrown } from './mythicals.js';
import { gemCubes, applyGemEnv } from './gems.js';
import { cart as buildCart, HELMETS, timberFrame, lantern, lumpy, dynamite as buildDynamite, nugget, diamond as buildDiamond, mat } from './models.js';

const STEP = 1; // track parameter per level
const WINDOW_BACK = 40;
const WINDOW_AHEAD = 6;

// Layer colours, shallow to deep: soft soil, hard soil, hard rock, solid rock.
const LAYER_ROCK = [0x6e5440, 0x57412f, 0x4d4a48, 0x3c4350];
const LAYER_GEMS = [0xf2c14e, 0x9fe0c8, 0xb79cff, 0x7fc8ff];

// The track's centre line. t is measured in levels; the line drifts side to
// side and keeps going deeper.
function trackPoint(t, out = new THREE.Vector3()) {
  return out.set(Math.sin(t * 0.55) * 2.6 + Math.sin(t * 0.21) * 1.6, -t * 0.55, -t * 6);
}
function trackFrame(t) {
  const p = trackPoint(t);
  const ahead = trackPoint(t + 0.01).sub(p).normalize();
  const side = new THREE.Vector3().crossVectors(ahead, new THREE.Vector3(0, 1, 0)).normalize();
  return { p, ahead, side };
}

function signTexture(level, state, label) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const x = c.getContext('2d');
  // A wooden plank.
  x.fillStyle = state === 'mythic' ? '#7a2e12' : state === 'locked' ? '#3a2c22' : '#6b4a30';
  x.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 26; i++) {
    x.strokeStyle = `rgba(0,0,0,${0.06 + Math.random() * 0.08})`;
    x.lineWidth = 2 + Math.random() * 3;
    x.beginPath();
    const y = Math.random() * 256;
    x.moveTo(0, y);
    x.bezierCurveTo(170, y + 8, 340, y - 8, 512, y + 4);
    x.stroke();
  }
  x.strokeStyle = 'rgba(0,0,0,.45)';
  x.lineWidth = 10;
  x.strokeRect(5, 5, 502, 246);
  const ink = state === 'mythic' ? '#ffc76a' : state === 'locked' ? '#8d7a68' : state === 'current' ? '#ffd27a' : '#f3e6cf';
  x.fillStyle = ink;
  x.textAlign = 'center';
  x.font = '600 44px system-ui, -apple-system, Segoe UI, sans-serif';
  x.fillText(label.toUpperCase(), 256, 72);
  x.font = '700 128px system-ui, -apple-system, Segoe UI, sans-serif';
  x.fillText(state === 'locked' || state === 'mythic' ? '?' : String(level), 256, 205);
  // Nail heads.
  x.fillStyle = '#2a2420';
  for (const [nx, ny] of [
    [26, 26],
    [486, 26],
    [26, 230],
    [486, 230],
  ]) {
    x.beginPath();
    x.arc(nx, ny, 8, 0, Math.PI * 2);
    x.fill();
  }
  if (state === 'cleared') {
    x.strokeStyle = '#7fd19a';
    x.lineWidth = 16;
    x.lineCap = 'round';
    x.beginPath();
    x.moveTo(400, 150);
    x.lineTo(430, 180);
    x.lineTo(478, 120);
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// A soft round dot for dust motes, so they read as specks, not squares.
function softDot() {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.4, 'rgba(255,255,255,0.5)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

// The realistic miner (rigged body, flannel and denim, bearded face, hard hat
// with a working headlamp) sitting in his cart, holding the rim.
const SEATED = {
  pelvis: [0, 0, 0],
  spine: [-0.08, 0, 0],
  chest: [-0.05, 0, 0],
  neck: [0.05, 0, 0],
  head: [0, 0, 0],
  lSh: [-0.55, 0.15, 0.32], lEl: [-0.9, 0, 0], lWr: [0, 0, 0],
  rSh: [-0.6, -0.15, -0.3], rEl: [-1.0, 0, 0], rWr: [0, 0, 0],
  lHip: [-1.45, 0, 0.12], lKn: [1.45, 0, 0], lAn: [0, 0, 0],
  rHip: [-1.45, 0, -0.12], rKn: [1.45, 0, 0], rAn: [0, 0, 0],
};
function seatedMiner(helmet) {
  const rig = makeMiner();
  const style = HELMETS[helmet] || HELMETS.classic;
  rig.root.traverse((o) => {
    if (o.isMesh && o.material?.color && o.material.color.getHex() === 0xe2a62a) {
      o.material = o.material.clone();
      o.material.color.setHex(style.color);
      if (style.metalness !== undefined) o.material.metalness = style.metalness;
    }
  });
  rig.setPose(SEATED);
  // his lower legs are hidden inside the cart
  rig.j.lKn.visible = false;
  rig.j.rKn.visible = false;
  // headlamp: a spot light plus a faint cone of light in the dust
  const lamp = new THREE.SpotLight(0xffe3b0, 30, 9, 0.38, 0.6, 1.6);
  const target = new THREE.Object3D();
  target.position.set(0, -0.4, 3);
  rig.lamp.add(lamp, target);
  lamp.target = target;
  const beamGeo = new THREE.ConeGeometry(0.75, 3.4, 32, 1, true);
  beamGeo.translate(0, -1.7, 0);
  beamGeo.rotateX(-Math.PI / 2);
  const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: 0xffe2a8, transparent: true, opacity: 0.03, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  beam.rotation.x = 0.12;
  rig.lamp.add(beam);
  let blinkAt = 2;
  return {
    root: rig.root,
    beam,
    idle(time) {
      const p = { ...SEATED };
      // looks around, shifts his weight, taps the rim, and blinks now and then
      p.neck = [0.05 + Math.sin(time * 0.5 + 1) * 0.06, Math.sin(time * 0.7) * 0.28 + Math.sin(time * 1.9) * 0.04, 0];
      p.head = [Math.sin(time * 0.6) * 0.06 - 0.04, Math.sin(time * 0.7 + 0.3) * 0.15, Math.sin(time * 0.4) * 0.04];
      p.spine = [-0.08 + Math.sin(time * 0.9) * 0.02, 0, Math.sin(time * 1.3) * 0.025];
      p.chest = [-0.05 + Math.sin(time * 1.8) * 0.012, 0, 0]; // breathing
      // the shoulders lift a little with each breath
      const breath = Math.sin(time * 1.8);
      p.lSh = [-0.55 + breath * 0.02, 0.15, 0.32];
      p.rSh = [-0.6 + breath * 0.02, -0.15, -0.3];
      const tap = Math.max(0, Math.sin(time * 6)) * (Math.sin(time * 0.35) > 0.6 ? 1 : 0);
      p.rWr = [-0.3 * tap, 0, 0];
      rig.setPose(p);
      if (time > blinkAt) {
        const k = (time - blinkAt) / 0.14;
        rig.setBlink(k < 0.5 ? k * 2 : Math.max(0, 2 - k * 2));
        if (k >= 1) blinkAt = time + 2.5 + Math.random() * 3;
      }
    },
  };
}

// How long the cart takes to roll to the next station after a win.
export const RIDE_SECONDS = 3.6;

// Eases towards a target at the same speed whatever the frame rate.
const follow = (dt, rate) => 1 - Math.exp(-dt * rate);

export function createMine(canvas, { level, layerOf, onSelect, reduceMotion = false, interactive = true, helmet = 'classic', cartStyle = 'timber', intro = false, introDelay = 0, onDoubleTap, mythicLevel = 0, trophies = [], pet = null, petStyle = '', gpuGate = null } = {}) {
  // Sharpness suits the phone, and a governor steps it down if frames run slow.
  // (No light here casts shadows, so the shadow pass stays off.)
  const { renderer, q: gfx } = makeRenderer(canvas);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  const fogColour = new THREE.Color(0x0f0c0a);
  scene.background = fogColour;
  scene.fog = new THREE.FogExp2(fogColour, 0.045);
  // The reflections' light map is drawn on the graphics chip, so it waits for
  // gpuGate with the shaders (see the end).
  let pmrem = null;
  let env = null;
  // graphics-chip drawing that waits for gpuGate (see the end)
  let gpuOpen = !gpuGate;
  const gpuLater = [];
  const makeEnv = () => {
    pmrem = new THREE.PMREMGenerator(renderer);
    env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
  };
  scene.environmentIntensity = 0.18;
  scene.add(new THREE.HemisphereLight(0x8a7a6a, 0x120d0a, 0.35));

  const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 120);

  const disposables = [];
  const keep = (x) => (disposables.push(x), x);

  // ---- Track, ground and walls -------------------------------------------
  const first = Math.max(0, level - WINDOW_BACK);
  const last = level + WINDOW_AHEAD;
  const tStart = first - 0.6;
  const tEnd = last + 0.9;

  const railMat = keep(new THREE.MeshStandardMaterial({ color: 0x9aa1a8, metalness: 0.9, roughness: 0.35 }));
  for (const offset of [-0.42, 0.42]) {
    const pts = [];
    for (let t = tStart; t <= tEnd; t += 0.1) {
      const { p, side } = trackFrame(t);
      pts.push(p.clone().addScaledVector(side, offset).add(new THREE.Vector3(0, 0.12, 0)));
    }
    const geo = keep(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 3, 0.045, 6, false));
    const rail = new THREE.Mesh(geo, railMat);
    rail.receiveShadow = true;
    scene.add(rail);
  }
  // Sleepers.
  const sleeperCount = Math.ceil((tEnd - tStart) / 0.1);
  const sleepers = new THREE.InstancedMesh(keep(new THREE.BoxGeometry(1.25, 0.09, 0.26)), keep(new THREE.MeshStandardMaterial({ map: keep(timberTexture([0.5, 0.4])), color: 0x9a8070, roughness: 0.9 })), sleeperCount);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s1 = new THREE.Vector3(1, 1, 1);
  // Iron tie plates where each rail sits on a sleeper (one instanced mesh).
  const plates = new THREE.InstancedMesh(keep(new THREE.BoxGeometry(0.2, 0.035, 0.2)), keep(new THREE.MeshStandardMaterial({ color: 0x3a3634, metalness: 0.7, roughness: 0.6 })), sleeperCount * 2);
  const jit = (k) => ((Math.sin(k * 12.9898) * 43758.5453) % 1 + 1) % 1;
  const up = new THREE.Vector3(0, 1, 0);
  for (let k = 0; k < sleeperCount; k++) {
    const t = tStart + k * 0.1;
    const { p, ahead, side } = trackFrame(t);
    q.setFromUnitVectors(new THREE.Vector3(0, 0, -1), new THREE.Vector3(ahead.x, 0, ahead.z).normalize());
    // Hand-laid look: each sleeper sits a touch skewed and at its own height.
    const qj = q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(up, (jit(k) - 0.5) * 0.09));
    m4.compose(p.clone().add(new THREE.Vector3(0, 0.045 + jit(k + 7) * 0.012, 0)), qj, s1);
    sleepers.setMatrixAt(k, m4);
    for (const [j, off] of [[0, -0.42], [1, 0.42]]) {
      m4.compose(p.clone().addScaledVector(side, off).add(new THREE.Vector3(0, 0.1, 0)), q, s1);
      plates.setMatrixAt(k * 2 + j, m4);
    }
  }
  sleepers.receiveShadow = true;
  plates.receiveShadow = true;
  scene.add(sleepers, plates);

  // Ground: a strip of gravel under the track.
  let groundGeo = null;
  let tunnelGeo = null;
  {
    const rows = Math.ceil((tEnd - tStart) / 0.1) + 1;
    const cols = 14;
    const pos = [];
    const uvs = [];
    const idx = [];
    for (let r = 0; r < rows; r++) {
      const { p, side } = trackFrame(tStart + r * 0.1);
      for (let c = 0; c <= cols; c++) {
        const u = (c / cols - 0.5) * 9.2; // runs under the tunnel walls
        const lift = Math.pow(Math.abs(u) / 4.6, 3) * 1.6;
        pos.push(p.x + side.x * u, p.y + lift - 0.02, p.z + side.z * u);
        uvs.push((c / cols) * 1.45, r / 40);
      }
    }
    for (let r = 0; r < rows - 1; r++)
      for (let c = 0; c < cols; c++) {
        const a = r * (cols + 1) + c;
        idx.push(a, a + cols + 1, a + 1, a + 1, a + cols + 1, a + cols + 2);
      }
    const geo = keep(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const gravel = keep(gravelTexture([3, 3]));
    const ground = new THREE.Mesh(geo, keep(new THREE.MeshStandardMaterial({ map: gravel, bumpMap: gravel, bumpScale: 3, color: 0x9a8a7a, roughness: 1 })));
    ground.receiveShadow = true;
    scene.add(ground);
    groundGeo = geo;
  }

  // Rock walls and ceiling: one continuous natural tunnel, plus loose rubble
  // and fallen rocks along the foot of the walls.
  {
    const tunnel = buildTunnel({ trackFrame, tStart, tEnd, rock: (t) => LAYER_ROCK[layerOf(Math.max(1, Math.round(t)))] });
    disposables.push({ dispose: tunnel.dispose });
    scene.add(tunnel.mesh);
    tunnelGeo = tunnel.mesh.geometry;
    const perLevel = 9;
    const geo = keep(lumpy(new THREE.IcosahedronGeometry(1, 3), 0.12, 4));
    const rockMap = keep(rockTexture({ base: '#9a8a7a', light: '200,185,165', dark: '40,30,22', repeat: [2, 2] }));
    const rockMat = keep(new THREE.MeshStandardMaterial({ map: rockMap, bumpMap: rockMap, bumpScale: 4, roughness: 0.9 }));
    const gemGeo = keep(new THREE.OctahedronGeometry(0.12, 0));
    const gemMat = keep(new THREE.MeshStandardMaterial({ roughness: 0.15, metalness: 0.3, emissiveIntensity: 0.9 }));
    // Rocks and gems are grouped in stretches of a few levels, one instanced
    // mesh each, so the stretches out of view are skipped instead of drawing
    // every rock in the mine each frame.
    const CHUNK = 4;
    const chunks = new Map();
    const chunkOf = (lv) => {
      const key = Math.floor(lv / CHUNK);
      if (!chunks.has(key)) chunks.set(key, { rocks: [], gems: [] });
      return chunks.get(key);
    };
    let seed = 1;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const colour = new THREE.Color();
    for (let lv = first; lv <= last + 1; lv++) {
      const layer = layerOf(Math.max(1, lv));
      for (let k = 0; k < perLevel; k++) {
        const t = lv - 0.5 + rnd();
        const { p, side } = trackFrame(t);
        const dir = rnd() > 0.5 ? 1 : -1;
        const u = dir * (2.0 + rnd() * 1.4);
        const s = 0.12 + rnd() * rnd() * 0.5;
        const lift = Math.pow(Math.abs(u) / 4.6, 3) * 1.6;
        const pos = p.clone().addScaledVector(side, u).add(new THREE.Vector3(0, lift + s * 0.35, 0));
        q.setFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6));
        m4.compose(pos, q, new THREE.Vector3(s * (1 + rnd() * 0.5), s * (0.55 + rnd() * 0.3), s));
        colour.setHex(LAYER_ROCK[layer]).offsetHSL(0, 0, 0.04 + (rnd() - 0.5) * 0.08);
        chunkOf(lv).rocks.push([m4.clone(), colour.clone()]);
      }
      for (let k = 0; k < 5; k++) {
        const t = lv - 0.5 + rnd();
        const { p, side } = trackFrame(t);
        const dir = rnd() > 0.5 ? 1 : -1;
        const a = dir > 0 ? 0.05 + rnd() * 0.6 : Math.PI - 0.05 - rnd() * 0.6;
        const w = shellPoint(p, side, a, 0.015);
        const pos = new THREE.Vector3(w.x, w.y, w.z);
        q.setFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6));
        const s = 0.5 + rnd() * 0.5;
        m4.compose(pos, q, new THREE.Vector3(s, s * 1.4, s));
        chunkOf(lv).gems.push([m4.clone(), new THREE.Color(LAYER_GEMS[layer])]);
      }
    }
    const instanced = (geom, material, list) => {
      const im = new THREE.InstancedMesh(geom, material, list.length);
      list.forEach(([mm, cc], i) => (im.setMatrixAt(i, mm), im.setColorAt(i, cc)));
      im.computeBoundingSphere();
      return im;
    };
    for (const { rocks, gems } of chunks.values()) {
      if (rocks.length) {
        const im = instanced(geo, rockMat, rocks);
        im.receiveShadow = true;
        scene.add(im);
      }
      if (gems.length) scene.add(instanced(gemGeo, gemMat, gems));
    }
    // Gems glow faintly in their own colour.
    gemMat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * 0.55;');
    };
  }

  // ---- Stations ------------------------------------------------------------
  const stations = new Map(); // level -> { group, sign, lamp }
  const signs = [];
  for (let lv = Math.max(1, first); lv <= last; lv++) {
    const { p, ahead } = trackFrame(lv * STEP);
    const g = new THREE.Group();
    g.position.copy(p);
    g.rotation.y = Math.atan2(-ahead.x, -ahead.z);
    const frame = mergeStatic(timberFrame(4.4, 3.2));
    g.add(frame);
    const state = lv < level ? 'cleared' : lv === level ? 'current' : 'locked';
    // The station where the next Mythical unlocks glows orange, as a goal ahead.
    const mythic = state === 'locked' && lv === mythicLevel;
    const tex = keep(signTexture(lv, mythic ? 'mythic' : state, lv === level ? 'Your level' : `Level ${lv}`));
    const sign = new THREE.Mesh(keep(new THREE.BoxGeometry(1.5, 0.75, 0.06)), [
      railMat,
      railMat,
      railMat,
      railMat,
      keep(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 })),
      keep(new THREE.MeshStandardMaterial({ color: 0x3a2a1e })),
    ]);
    // Box faces: +z is index 4; the sign faces back down the track, towards the camera.
    // The four edges share one material, so they draw as one group (3 calls, not 6).
    sign.geometry.clearGroups();
    sign.geometry.addGroup(0, 24, 0);
    sign.geometry.addGroup(24, 6, 4);
    sign.geometry.addGroup(30, 6, 5);
    sign.position.set(0, 2.62, 0.2);
    sign.userData.level = lv;
    sign.castShadow = true;
    g.add(sign);
    signs.push(sign);
    const lamp = mergeStatic(lantern());
    lamp.position.set(-1.75, 2.75, 0.3);
    g.add(lamp);
    if (state === 'locked') {
      // Boarded up: two planks across the portal.
      const plank = new THREE.MeshStandardMaterial({ map: keep(timberTexture([1.6, 0.3])), color: 0x8a6a50, roughness: 0.9 });
      keep(plank);
      for (const [y, rz] of [
        [1.3, 0.32],
        [1.5, -0.3],
      ]) {
        const b = new THREE.Mesh(keep(new THREE.BoxGeometry(4.7, 0.28, 0.1)), plank);
        b.position.set(0, y, 0.1);
        b.rotation.z = rz;
        b.castShadow = true;
        g.add(b);
      }
      if (lv === level + 1) {
        const dyn = mergeStatic(buildDynamite());
        dyn.scale.setScalar(0.32);
        dyn.position.set(-1.2, 0.35, 0.5);
        g.add(dyn);
        g.userData.dynamite = dyn;
      }
    }
    if (mythic) {
      tex.needsUpdate = true;
      sign.material[4].emissive = new THREE.Color(0xff7a2a);
      sign.material[4].emissiveMap = tex;
      sign.material[4].emissiveIntensity = 0.55;
      const glow = new THREE.PointLight(0xff7a2a, 6, 6, 1.6);
      glow.position.set(0, 2.6, 0.9);
      g.add(glow);
      const halo = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: keep(softDot()), color: 0xff8a3a, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })));
      halo.scale.set(3.2, 2, 1);
      halo.position.set(0, 2.62, 0.12);
      g.add(halo);
      g.userData.mythicHalo = halo;
    }
    g.userData.planks = g.children.filter((c) => c.geometry?.parameters?.width === 4.7);
    scene.add(g);
    stations.set(lv, { group: g, sign, lamp, state });
  }

  // A pool of warm lights that follows the stations nearest the camera.
  // Weak phones get two (each light costs every pixel of every lit surface).
  const lowGfx = gfx.tier === 'low';
  const lights = Array.from({ length: lowGfx ? 2 : 4 }, () => {
    const l = new THREE.PointLight(0xffb469, 9, 11, 1.6);
    scene.add(l);
    return l;
  });

  // A soft warm fill that travels with the camera, so the miner and cart in
  // the foreground read clearly, and a cool glow deep down the tunnel that
  // rims the rock and gives the shot depth.
  const fill = new THREE.PointLight(0xffd6a8, 2.6, 7, 1.4);
  fill.position.set(0.6, 0.9, 0.4);
  camera.add(fill);
  scene.add(camera);
  const deep = new THREE.PointLight(0x6fa8c8, 10, 16, 1.5);
  scene.add(deep);

  // ---- Cart and miner -------------------------------------------------------------
  const cartGroup = new THREE.Group();
  const cartMesh = buildCart({ style: cartStyle, showLoad: false });
  // The spinning wheels merge on their own; the rest of the cart is one piece.
  cartMesh.userData.wheels.forEach((w) => mergeStatic(w));
  mergeStatic(cartMesh, { keep: cartMesh.userData.wheels });
  cartMesh.rotation.y = Math.PI / 2; // cart's long side runs across the track
  cartMesh.scale.setScalar(0.92);
  cartGroup.add(cartMesh);
  const m = seatedMiner(helmet);
  m.root.scale.setScalar(0.95);
  m.root.position.set(0, 0.0, 0.1);
  m.root.rotation.y = Math.PI; // facing down the track, his back to the player
  cartGroup.add(m.root);
  // The pet canary flies small above the miner's shoulder and faces down the
  // track with him. petStyle picks how it flies. Cheaper materials: no new lights.
  let canary = null;
  let petPath = null;
  if (pet) {
    const style = petStyle || 'glide';
    canary = style === 'shoulder' ? makeCanary(pet, { lite: true }) : makeFlyingCanary(pet, { lite: true });
    const perch = new THREE.Group(); // holds the size and place (the bird animates its own scale)
    // top of the helmet (the lamp's light cone is left out of the measure)
    const box = new THREE.Box3();
    m.root.updateMatrixWorld(true);
    m.root.traverse((o) => { if (o.isMesh && o !== m.beam) box.expandByObject(o); });
    const top = box.max.y;
    const sh = { x: 0.22, y: top - 0.4, z: 0.1 }; // his right shoulder (he faces -z)
    perch.rotation.y = Math.PI; // same way as the miner
    if (style === 'shoulder') {
      perch.scale.setScalar(0.11);
      perch.position.set(sh.x, sh.y, sh.z);
      canary.setMode('perch');
    } else {
      perch.scale.setScalar(0.135);
      perch.rotation.y = Math.PI + 0.55; // heading down the track, turned a little so its side shows
      canary.setMode(style === 'glide' ? 'glide' : 'hover');
      const base = new THREE.Vector3(sh.x + 0.2, sh.y + 0.16, sh.z + 0.05);
      perch.position.copy(base);
      petPath = (t) => {
        if (style === 'circle') {
          // slow loops around his helmet, always heading the way it flies
          const a = t * 0.9;
          perch.position.set(Math.cos(a) * 0.32, top + 0.03 + Math.sin(t * 2.1) * 0.04, 0.05 + Math.sin(a) * 0.24);
          perch.rotation.y = -a;
          perch.rotation.z = 0.25;
        } else if (style === 'glide') {
          // drifts in a lazy figure of eight beside his head
          perch.position.set(base.x + Math.sin(t * 0.7) * 0.07, base.y + Math.sin(t * 1.4) * 0.05, base.z + Math.sin(t * 0.35) * 0.06);
          perch.rotation.z = Math.cos(t * 0.7) * 0.25;
        } else {
          // hovers on the spot like a hummingbird, bobbing gently
          perch.position.set(base.x + Math.sin(t * 0.9) * 0.03, base.y + Math.sin(t * 1.7) * 0.03, base.z);
        }
      };
    }
    perch.add(canary.root);
    cartGroup.add(perch);
  }
  scene.add(cartGroup);
  const lampTarget = new THREE.Object3D();
  scene.add(lampTarget);

  // Dust in the lamp light.
  const dustCount = 260;
  const dustGeo = keep(new THREE.BufferGeometry());
  const dustPos = new Float32Array(dustCount * 3);
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, keep(new THREE.PointsMaterial({ color: 0xffd9a0, size: 0.05, map: keep(softDot()), alphaTest: 0.01, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })));
  scene.add(dust);
  const placeDust = (t) => {
    for (let k = 0; k < dustCount; k++) {
      const { p, side } = trackFrame(t - 1 + Math.random() * 2.5);
      dustPos[k * 3] = p.x + side.x * (Math.random() - 0.5) * 5;
      dustPos[k * 3 + 1] = p.y + Math.random() * 3.2;
      dustPos[k * 3 + 2] = p.z + side.z * (Math.random() - 0.5) * 5;
    }
    dustGeo.attributes.position.needsUpdate = true;
  };
  placeDust(level);

  // ---- Blast effect --------------------------------------------------------
  const debrisGeo = keep(lumpy(new THREE.IcosahedronGeometry(0.16, 0), 0.5, 9));
  const debris = new THREE.InstancedMesh(debrisGeo, keep(new THREE.MeshStandardMaterial({ color: 0x6b5442, roughness: 1, flatShading: true })), 70);
  debris.visible = false;
  scene.add(debris);
  const fireball = new THREE.Mesh(keep(new THREE.SphereGeometry(1, 24, 16)), keep(new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0, toneMapped: false, depthWrite: false })));
  scene.add(fireball);
  // The blast's flash borrows the deep tunnel light for its moment, rather than
  // a light of its own: every extra light is paid for on every pixel, every frame.
  const deepColour = deep.color.clone();
  const blastColour = new THREE.Color(0xffa040);
  // Treasure that flies out of the blast towards the camera.
  const haul = [];
  let haulPlan = null;
  // The haul's nuggets and gems are built when the ride starts, not at the
  // blast, and their shaders are compiled then too, so the blast never hitches
  // (Hasan 2026-12-09: the blast "gets stuck").
  let haulPieces = [];
  function prepareHaul() {
    haulPieces.forEach((o) => scene.remove(o));
    haulPieces = [];
    if (!haulPlan) return;
    const goldMat = mat.gold();
    keep(goldMat);
    const nuggets = Math.min(14, Math.max(haulPlan.gold ? 5 : 0, Math.round(haulPlan.gold / 1.5)));
    for (let k = 0; k < nuggets; k++) haulPieces.push(nugget(k + 3, 0.34, goldMat));
    for (let k = 0; k < (haulPlan.diamonds || 0) * 3; k++) {
      const gem = buildDiamond();
      gem.scale.setScalar(0.38);
      haulPieces.push(gem);
    }
    haulPieces.forEach((obj) => {
      obj.visible = false;
      scene.add(obj);
    });
  }
  // Compiles every shader the blast will use (debris, fireball, haul) now,
  // while they are still hidden: compile() only looks at visible objects, so
  // they are shown for that one synchronous call and hidden again at once.
  function warmBlast() {
    try {
      compileGently(renderer, scene, camera, { hidden: true }).catch(() => {});
    } catch {}
  }
  function spawnHaul(centre) {
    if (!haulPieces.length) return;
    const toCam = camera.position.clone().sub(centre).normalize();
    haulPieces.forEach((obj, k) => {
      obj.position.copy(centre);
      obj.visible = true;
      const spread = new THREE.Vector3((Math.random() - 0.5) * 3.2, Math.random() * 2.6 + 1.2, (Math.random() - 0.5) * 3.2);
      haul.push({ obj, v: toCam.clone().multiplyScalar(5 + Math.random() * 3).add(spread), spin: new THREE.Vector3(Math.random() * 8, Math.random() * 8, 0), delay: k * 0.025 });
    });
    haulPieces = [];
  }

  // ---- State and animation --------------------------------------------------------
  let cartT = level - 0.35; // the cart waits just before its station
  let focusT = level;
  let camT = reduceMotion ? level : level - 0.9; // the intro glides in
  let ride = null;
  let home = level; // the station the cart belongs at
  let blastAt = -1;
  let blastCentre = new THREE.Vector3();
  const debrisState = [];
  const clock = new THREE.Clock();
  let running = true;
  let raf = 0;

  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const tmp = new THREE.Vector3();

  function placeCart(t, wheelSpin) {
    const { p, ahead } = trackFrame(t);
    cartGroup.position.copy(p).add(new THREE.Vector3(0, 0.08, 0));
    cartGroup.rotation.set(0, Math.atan2(-ahead.x, -ahead.z), 0);
    cartGroup.rotateX(Math.asin(Math.max(-1, Math.min(1, ahead.y))) * 1);
    cartMesh.userData.wheels.forEach((w) => (w.rotation.z -= wheelSpin));
  }

  function resize() {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Narrow screens need a wider view to keep the station in frame.
    // Wide screens (laptops) need a tighter one, or the last station's sign
    // hangs into the top corner under the buttons.
    camera.fov = w / h < 0.8 ? 64 : w / h > 1.2 ? 42 : 50;
    camera.updateProjectionMatrix();
  }
  // Only the stretch of mine near the camera is drawn: the fog hides
  // everything beyond about seven levels ahead, and the camera never looks
  // back. The tunnel and gravel are single meshes in track order, so a draw
  // range picks out the rows in view; stations outside the stretch are hidden.
  const VIEW_BACK = 1.5;
  const VIEW_AHEAD = 7.5;
  let lastWin = null;
  function drawWindow(t) {
    const a = Math.max(tStart, t - VIEW_BACK);
    const b = Math.min(tEnd, t + VIEW_AHEAD);
    const key = Math.round(a * 10);
    if (key === lastWin) return;
    lastWin = key;
    if (tunnelGeo) {
      const r0 = Math.max(0, Math.floor((a - tStart) * 12));
      const r1 = Math.ceil((b - tStart) * 12);
      tunnelGeo.setDrawRange(r0 * 84 * 6, Math.max(0, r1 - r0) * 84 * 6);
    }
    if (groundGeo) {
      const r0 = Math.max(0, Math.floor((a - tStart) * 10));
      const r1 = Math.ceil((b - tStart) * 10);
      groundGeo.setDrawRange(r0 * 14 * 6, Math.max(0, r1 - r0) * 14 * 6);
    }
    for (const [lv, st] of stations) st.group.visible = lv * STEP >= a - 1 && lv * STEP <= b + 0.5;
  }
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  // Resolves once the first frame is on screen, so the loader can wait for it.
  let markReady;
  const ready = new Promise((r) => (markReady = r));
  // Silky beats sharp: if frames run slow, render fewer pixels.
  const gov = governor(renderer, gfx, resize);
  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    gov.tick(now);
    const dt = Math.min(clock.getDelta(), 0.05);
    const time = clock.elapsedTime;

    // Ride: the cart rolls from one station to the next.
    let spin = 0;
    if (ride) {
      const k = Math.min(1, (time - ride.start) / ride.duration);
      const e = ride.easeOut ? 1 - Math.pow(1 - k, 3) : k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const prev = cartT;
      cartT = ride.from + (ride.to - ride.from) * e;
      spin = (cartT - prev) * 30;
      focusT = cartT + 0.35;
      if (ride.target != null && k >= 0.62 && blastAt < 0) startBlast(ride.target);
      if (k >= 1) {
        const done = ride.resolve;
        const wasIntro = ride.target == null;
        if (ride.target != null) home = ride.target;
        ride = null;
        if (wasIntro) setTimeout(() => done?.(), 120);
        else setTimeout(done, 650);
      }
    }
    else {
      // Scrolling back along the track: the cart rolls with the view, but
      // never past the player's own station.
      const want = Math.min(home, focusT) - 0.35;
      const prev = cartT;
      cartT += (want - cartT) * follow(dt, 3.2);
      spin = (cartT - prev) * 30;
    }
    placeCart(cartT, spin);

    // Camera: behind and above the focused point, looking a little ahead.
    camT += (focusT - camT) * follow(dt, ride ? 6 : 2.2);
    const behind = camT - 0.86;
    const { p: cp, side: cs } = trackFrame(behind);
    camPos.copy(cp).addScaledVector(cs, 1.35).add(tmp.set(0, 1.95, 0));
    const sway = reduceMotion ? 0 : Math.sin(time * 0.4) * 0.12;
    camPos.y += sway * 0.5;
    camera.position.copy(camPos);
    trackPoint(camT - 0.08, camLook).add(tmp.set(0, 1.35, 0));
    camera.lookAt(camLook);
    drawWindow(camT);
    trackPoint(camT + 2.4, deep.position).add(tmp.set(0, 1.6, 0));
    if (blastAt >= 0) {
      const age = time - blastAt;
      const shake = Math.max(0, 0.5 - age) * 0.35;
      camera.position.x += (Math.random() - 0.5) * shake;
      camera.position.y += (Math.random() - 0.5) * shake;
    }

    // Lights follow the nearest stations.
    const nearest = Math.round(camT);
    lights.forEach((l, k) => {
      const lv = nearest - 1 + k;
      const st = stations.get(lv);
      if (!st) return (l.intensity = 0);
      st.lamp.getWorldPosition(l.position);
      l.position.y -= 0.25;
      const flicker = reduceMotion ? 1 : 0.92 + Math.sin(time * 7 + k * 3) * 0.04 + Math.sin(time * 13 + k) * 0.04;
      l.intensity = (st.state === 'locked' ? 3 : st.state === 'current' ? 14 : 8) * flicker;
      l.color.setHex(st.state === 'current' ? 0xffc070 : 0xff9f55);
    });

    // The miner looks around while waiting, and his lamp follows his head.
    if (!reduceMotion) {
      m.idle(time);
      canary?.update(time);
      petPath?.(time);
    }
    m.beam.material.opacity = 0.03 + (reduceMotion ? 0 : Math.sin(time * 3) * 0.008);

    // Dust drifts slowly.
    if (!reduceMotion) {
      const arr = dustGeo.attributes.position.array;
      const drift = dt * 0.09; // the same pace at 30, 60 or 120 frames a second
      for (let k = 0; k < dustCount; k++) arr[k * 3 + 1] += Math.sin(time + k) * drift;
      dustGeo.attributes.position.needsUpdate = true;
      const dyn = stations.get(level + 1)?.group.userData.dynamite?.userData.spark;
      if (dyn) dyn.scale.setScalar(0.8 + Math.random() * 0.5);
      const halo = stations.get(mythicLevel)?.group.userData.mythicHalo;
      if (halo) halo.material.opacity = 0.4 + Math.sin(time * 2.2) * 0.18;
    }

    // Blast.
    if (blastAt >= 0) {
      const age = time - blastAt;
      fireball.material.opacity = Math.max(0, 0.95 - age * 1.6);
      fireball.scale.setScalar(0.4 + age * 7);
      const flash = Math.max(0, 260 * (1 - age * 1.4));
      if (flash > 0) {
        deep.position.copy(blastCentre);
        deep.color.copy(blastColour);
        deep.intensity = flash;
        deep.distance = 26;
        deep.decay = 1.4;
      } else if (deep.intensity !== 10) {
        deep.color.copy(deepColour);
        deep.intensity = 10;
        deep.distance = 16;
        deep.decay = 1.5;
      }
      debris.visible = age < 2.4;
      debrisState.forEach((d, k) => {
        d.v.y -= 9.8 * dt;
        d.p.addScaledVector(d.v, dt);
        if (d.p.y < d.floor) {
          d.p.y = d.floor;
          d.v.multiplyScalar(0.3);
          d.v.y = Math.abs(d.v.y) * 0.3;
        }
        d.r.x += dt * d.spin;
        d.r.y += dt * d.spin;
        q.setFromEuler(d.r);
        m4.compose(d.p, q, tmp.setScalar(d.s));
        debris.setMatrixAt(k, m4);
      });
      debris.instanceMatrix.needsUpdate = true;
      for (const h of haul) {
        if (age < h.delay) continue;
        h.v.y -= 6 * dt;
        h.obj.position.addScaledVector(h.v, dt);
        h.obj.rotation.x += h.spin.x * dt;
        h.obj.rotation.y += h.spin.y * dt;
      }
    }

    renderer.render(scene, camera);
    if (markReady) {
      markReady();
      markReady = null;
    }
  }

  function startBlast(target) {
    const st = stations.get(target);
    blastAt = clock.elapsedTime;
    if (!st) return;
    st.group.getWorldPosition(blastCentre);
    blastCentre.y += 1.2;
    fireball.position.copy(blastCentre);
    st.group.userData.planks?.forEach((p) => (p.visible = false));
    spawnHaul(blastCentre);
    if (st.group.userData.dynamite) st.group.userData.dynamite.visible = false;
    debrisState.length = 0;
    for (let k = 0; k < 70; k++) {
      debrisState.push({
        p: blastCentre.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.5, (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 1.5)),
        v: new THREE.Vector3((Math.random() - 0.5) * 9, Math.random() * 7 + 1, (Math.random() - 0.5) * 9),
        r: new THREE.Euler(Math.random() * 6, Math.random() * 6, 0),
        spin: (Math.random() - 0.5) * 12,
        s: 0.6 + Math.random() * 1.4,
        floor: blastCentre.y - 1.1,
      });
    }
  }

  // ---- Interaction: drag or scroll along the track, tap a sign -------------------
  const minT = Math.max(1, first);
  const maxT = level + 1;
  let drag = null;
  const ray = new THREE.Raycaster();
  const ptr = new THREE.Vector2();
  let busy = false;
  function onDown(e) {
    if (busy) return;
    drag = { x: e.clientX, y: e.clientY, t: focusT, moved: false };
  }
  function onMove(e) {
    if (!drag) return;
    const d = (e.clientX - drag.x) * -0.006 + (e.clientY - drag.y) * 0.008;
    if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 6) drag.moved = true;
    if (drag.moved) focusT = Math.max(minT, Math.min(maxT, drag.t + d));
  }
  let lastTap = 0;
  function onUp(e) {
    if (drag && !drag.moved) {
      const now = performance.now();
      if (now - lastTap < 320) {
        lastTap = 0;
        drag = null;
        onDoubleTap?.();
        return;
      }
      lastTap = now;
      const r = canvas.getBoundingClientRect();
      ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ptr, camera);
      const hit = ray.intersectObjects(signs, false)[0];
      if (hit) {
        const lv = hit.object.userData.level;
        focusT = lv;
        onSelect?.(lv);
      }
    } else if (drag) {
      // Snap to the nearest station.
      focusT = Math.max(minT, Math.min(level, Math.round(focusT)));
      onSelect?.(Math.round(focusT), { passive: true });
    }
    drag = null;
  }
  let wheelSnap = 0;
  function onWheel(e) {
    e.preventDefault();
    if (busy) return;
    focusT = Math.max(minT, Math.min(maxT, focusT + Math.sign(e.deltaY) * 0.25));
    clearTimeout(wheelSnap);
    wheelSnap = setTimeout(() => {
      focusT = Math.max(minT, Math.min(level, Math.round(focusT)));
      onSelect?.(Math.round(focusT), { passive: true });
    }, 180);
  }
  if (interactive) {
    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });
  }

  // The miner's entrance: the cart rolls in out of the dark and brakes at his station.
  if (intro && !reduceMotion) {
    cartT = level - 1.7;
    focusT = cartT + 0.35;
    camT = focusT;
    ride = { from: cartT, to: level - 0.35, start: 0.35 + introDelay, duration: 3.2, target: null, easeOut: true, resolve: null };
  }

  // Weak phones: the rock, gravel, timber and signs use simpler lighting
  // (Lambert, no fine bump detail). The miner, cart and pet keep their looks.
  // In tests this roughly doubled the home screen's frame rate on a slow chip.
  if (lowGfx) {
    const swap = new Map();
    const lite = (m) => {
      if (!m?.isMeshStandardMaterial) return m;
      if (!swap.has(m)) {
        const l = new THREE.MeshLambertMaterial({ color: m.color, map: m.map, emissive: m.emissive, emissiveMap: m.emissiveMap, emissiveIntensity: m.emissiveIntensity, transparent: m.transparent, opacity: m.opacity, side: m.side, vertexColors: m.vertexColors, flatShading: m.flatShading, depthWrite: m.depthWrite, alphaTest: m.alphaTest });
        if (m.onBeforeCompile) l.onBeforeCompile = m.onBeforeCompile;
        swap.set(m, l);
        keep(l);
      }
      return swap.get(m);
    };
    const skip = new Set();
    cartGroup.traverse((o) => skip.add(o));
    scene.traverse((o) => {
      if (!o.isMesh || skip.has(o)) return;
      o.material = Array.isArray(o.material) ? o.material.map(lite) : lite(o.material);
    });
    // Lambert doesn't take the reflection light the other surfaces get, so a
    // flat warm ambient makes up for it (an ambient light costs almost nothing).
    scene.add(new THREE.AmbientLight(0xffd9b0, 1.6));
  }

  // Compile the shaders before the first frame (in the background where the
  // phone supports it), so the first frames don't hitch.
  const start = () => {
    if (running && !paused) raf = requestAnimationFrame(frame);
  };
  let paused = false;
  // Shaders are built before the first frame. Where the phone can compile them
  // in the background (KHR_parallel_shader_compile), that runs first, so what
  // moves on screen meanwhile doesn't stall; compileGently then catches any
  // left (shadow / glass variants), one per frame. gpuGate can hold the
  // graphics-chip work back until a caller is ready for it.
  Promise.resolve(gpuGate).then(() => {
    if (!running) return;
    gpuOpen = true;
    makeEnv();
    gpuLater.splice(0).forEach((f) => f());
    const parallel = renderer.extensions.has('KHR_parallel_shader_compile');
    const warm = parallel
      ? renderer.compileAsync(scene, camera).catch(() => {}).then(() => compileGently(renderer, scene, camera))
      : compileGently(renderer, scene, camera);
    warm.then(start, start);
  });

  return {
    canvas,
    ready,
    // Stop drawing while another screen is showing, and carry on when it returns.
    pause() {
      if (paused) return;
      paused = true;
      cancelAnimationFrame(raf);
    },
    resume() {
      if (!paused || !running) return;
      paused = false;
      busy = false;
      clock.getDelta(); // no jump after the pause
      gov.reset();
      resize();
      // draw at once, so a canvas just moved onto a new screen is never blank for a frame
      frame(performance.now());
    },
    setInteractive(on) {
      busy = !on;
    },
    // True while the cart is on the move (the intro roll, a ride or a rush).
    riding() {
      return !!ride;
    },
    focus(lv) {
      focusT = Math.max(minT, Math.min(maxT, lv));
    },
    // After a win: an unhurried roll to the next station, so the reward can sink in.
    rideTo(target, bonus = null) {
      haulPlan = bonus && (bonus.gold || bonus.diamonds) ? bonus : null;
      prepareHaul();
      warmBlast();
      return new Promise((resolve) => {
        focusT = cartT + 0.35;
        camT = focusT;
        ride = { from: cartT, to: target - 0.35, start: clock.elapsedTime + 0.25, duration: reduceMotion ? 0.6 : RIDE_SECONDS, target, resolve };
      });
    },
    // Looking back at a cleared station and pressing Play: the cart races
    // forward along the rail, faster than a normal ride, to the player's level.
    rushTo(target) {
      const to = target - 0.35;
      const from = cartT;
      const dist = to - from;
      if (dist < 0.3) return Promise.resolve();
      busy = true;
      return new Promise((resolve) => {
        ride = { from, to, start: clock.elapsedTime + 0.05, duration: reduceMotion ? 0.3 : Math.min(2.6, 0.9 + dist * 0.25), target: null, resolve };
      });
    },
    // The canary hops and chirps (tapped from the home screen's pet button).
    petHop() {
      canary?.hop();
    },
    dispose() {
      running = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('wheel', onWheel);
      scene.traverse((o) => {
        o.geometry?.dispose?.();
        [].concat(o.material || []).forEach((mm) => {
          mm.map?.dispose?.();
          mm.dispose?.();
        });
      });
      disposables.forEach((d) => d.dispose?.());
      env?.dispose();
      pmrem?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
