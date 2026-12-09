// The pet canary in flight: a streamlined bird with its body level, long
// two-part wings that really beat (the hand lags behind the arm, the way a
// real wing bends) and a fanned tail. Seen mostly from behind on the home
// screen, so the silhouette matters most: spread wings, round head, tail fan.
//
//   makeFlyingCanary(stage, { lite }) -> { root, update(time), setMode('hover'|'glide'), flapBurst() }
//
// The bird faces +z, centred on its body, about 2.4 units from wingtip to wingtip.
import * as THREE from 'three';
import { STAGE_LOOKS, featherMat, sphere, blade } from './canary.js';

// A flat wing panel from an outline in the x/z plane (x = out along the wing,
// z = forward), given a little thickness and a soft rounded edge.
function panel(points, mat, depth = 0.03) {
  const shape = new THREE.Shape();
  points.forEach(([x, z], k) => (k ? shape.lineTo(x, -z) : shape.moveTo(x, -z)));
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 3, curveSegments: 8 });
  geo.rotateX(-Math.PI / 2); // shape's y becomes -z, so pass z positive = forward
  geo.translate(0, -depth / 2, 0);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

export function makeFlyingCanary(stage = 'canary', { lite = false } = {}) {
  const look = STAGE_LOOKS[stage] || STAGE_LOOKS.canary;
  const W = look.wingSize;
  const root = new THREE.Group();
  const bird = new THREE.Group(); // bobs with the wingbeats
  root.add(bird);

  const bodyM = featherMat(look.body, look, lite);
  const bellyM = featherMat(look.belly, look, lite, { part: 'belly' });
  const wingM = featherMat(look.wing, look, lite);
  const tipM = featherMat(look.tip, look, lite);
  const beakM = look.metal
    ? new THREE.MeshPhysicalMaterial({ color: 0xfff2c0, metalness: 1, roughness: 0.15 })
    : new THREE.MeshStandardMaterial({ color: look.beak, roughness: 0.35 });
  const eyeM = new THREE.MeshStandardMaterial({ color: 0x120a06, roughness: 0.08 });
  const shineM = new THREE.MeshBasicMaterial({ color: 0xffffff });

  // Body: a smooth teardrop lying level, fuller at the chest.
  const body = sphere(0.5, bodyM, 40);
  body.scale.set(0.54, 0.5, 1.12);
  const rump = sphere(0.36, bodyM, 32);
  rump.scale.set(0.66, 0.56, 1.3);
  rump.position.set(0, 0.03, -0.46);
  const belly = sphere(0.44, bellyM, 32);
  belly.scale.set(0.5, 0.38, 1);
  belly.position.set(0, -0.09, 0.06);
  bird.add(body, rump, belly);

  // Head, a little up and forward, with a short neck blend.
  const head = new THREE.Group();
  head.position.set(0, 0.13, 0.58);
  bird.add(head);
  const R = 0.25 + (look.head - 0.4) * 0.5;
  const skull = sphere(R, bodyM, 36);
  const nape = sphere(R * 0.95, bodyM, 24);
  nape.position.set(0, -0.08, -0.16);
  head.add(skull, nape);
  for (const s of [-1, 1]) {
    const eye = sphere(R * 0.2, eyeM, 16);
    eye.scale.set(0.6, 1.05, 1);
    eye.position.set(s * R * 0.78, R * 0.18, R * 0.5);
    const shine = sphere(R * 0.06, shineM, 8);
    shine.position.set(s * R * 0.86, R * 0.26, R * 0.56);
    head.add(eye, shine);
  }
  const beakGeo = new THREE.ConeGeometry(R * 0.32, R * 0.7, 18);
  beakGeo.rotateX(Math.PI / 2);
  beakGeo.scale(1, 0.7, 1);
  const beak = new THREE.Mesh(beakGeo, beakM);
  beak.position.set(0, -R * 0.08, R * 1.15);
  head.add(beak);

  // Stage extras: the little hard hat (lantern, golden) or the crown (crystal).
  let lamp = null;
  if (look.helmet) {
    const hatM = new THREE.MeshPhysicalMaterial({ color: look.helmet, roughness: 0.3, metalness: look.metal ? 1 : 0.1, clearcoat: lite ? 0 : 1, clearcoatRoughness: 0.15 });
    const hat = new THREE.Mesh(new THREE.SphereGeometry(R * 1.04, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), hatM);
    hat.position.y = R * 0.18;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.2, R * 1.2, R * 0.08, 28), hatM);
    brim.position.y = R * 0.2;
    head.add(hat, brim);
    if (look.gem) {
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(R * 0.16), new THREE.MeshStandardMaterial({ color: look.gem, roughness: 0.1, emissive: look.gem, emissiveIntensity: 0.3 }));
      gem.position.set(0, R * 0.62, R * 0.92);
      head.add(gem);
    } else {
      lamp = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.2, R * 0.2, R * 0.12, 16), new THREE.MeshBasicMaterial({ color: 0xfff1b0 }));
      lamp.rotation.x = Math.PI / 2;
      lamp.position.set(0, R * 0.55, R * 0.98);
      head.add(lamp);
    }
  }
  let crown = null;
  if (look.crown) {
    crown = new THREE.Group();
    crown.position.y = R * 0.82;
    const goldM = new THREE.MeshStandardMaterial({ color: 0xffcf3a, metalness: 1, roughness: 0.2 });
    crown.add(new THREE.Mesh(new THREE.CylinderGeometry(R * 0.5, R * 0.55, R * 0.22, 20, 1, true), goldM));
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(R * 0.1, R * 0.32, 8), goldM);
      spike.position.set(Math.sin(a) * R * 0.5, R * 0.24, Math.cos(a) * R * 0.5);
      crown.add(spike);
    }
    head.add(crown);
  }

  // Tail: a fan of long feathers behind, spread flat.
  const tail = new THREE.Group();
  tail.position.set(0, 0.06, -0.82);
  const nT = 7;
  for (let k = 0; k < nT; k++) {
    const a = (k / (nT - 1) - 0.5) * 1.1;
    const f = blade(0.7 * look.tail, 0.17, k % 2 ? tipM : wingM);
    // blade runs along -y; lay it back along -z and fan it out
    f.rotation.set(-Math.PI / 2, 0, 0);
    const holder = new THREE.Group();
    holder.rotation.y = a;
    holder.add(f);
    tail.add(holder);
  }
  bird.add(tail);

  // Wings: arm (shoulder to wrist) and hand (wrist to tip) with long primaries.
  const wings = [];
  for (const s of [-1, 1]) {
    const shoulder = new THREE.Group();
    shoulder.position.set(s * 0.24, 0.14, 0.12);
    const arm = panel(
      [[0, 0.24], [0.3 * W, 0.24], [0.58 * W, 0.18], [0.62 * W, -0.14], [0.45 * W, -0.36], [0.22 * W, -0.42], [0.04, -0.38], [0, -0.1]].map(([x, z]) => [s * x, z]),
      wingM,
    );
    shoulder.add(arm);
    const coverts = panel(
      [[0, 0.22], [0.5 * W, 0.17], [0.5 * W, 0.0], [0.25 * W, -0.06], [0, -0.04]].map(([x, z]) => [s * x, z]),
      bodyM,
      0.02,
    );
    coverts.position.y = 0.03;
    shoulder.add(coverts);
    const wrist = new THREE.Group();
    wrist.position.set(s * 0.56 * W, 0, 0.02);
    shoulder.add(wrist);
    const hand = panel(
      [[0, 0.17], [0.32 * W, 0.12], [0.62 * W, -0.04], [0.48 * W, -0.22], [0.12 * W, -0.3], [0, -0.24]].map(([x, z]) => [s * x, z]),
      wingM,
    );
    wrist.add(hand);
    // primaries: long feathers fanning out from the hand's trailing edge
    const nP = 6;
    for (let k = 0; k < nP; k++) {
      const len = (0.46 + k * 0.04) * W;
      const f = blade(len, 0.14 * W, k % 2 ? tipM : wingM);
      const holder = new THREE.Group();
      holder.position.set(s * (0.12 + k * 0.07) * W, 0, -0.1 + k * 0.03);
      // blade runs along -y: turn it to point out and back along the wing
      f.rotation.set(Math.PI / 2, 0, 0);
      holder.rotation.y = -s * (Math.PI / 2 - (0.75 - k * 0.12));
      holder.add(f);
      wrist.add(holder);
    }
    // secondaries along the arm's trailing edge
    for (let k = 0; k < 4; k++) {
      const f = blade(0.3 * W, 0.14 * W, k % 2 ? tipM : wingM);
      const holder = new THREE.Group();
      holder.position.set(s * (0.1 + k * 0.13) * W, -0.01, -0.26);
      f.rotation.set(Math.PI / 2, 0, 0);
      holder.rotation.y = -s * 0.12 * k;
      holder.add(f);
      shoulder.add(holder);
    }
    bird.add(shoulder);
    wings.push({ shoulder, wrist, s });
  }

  let mode = 'hover';
  let burstAt = -10;
  let nextBurst = 1;
  let now = 0;
  function update(t) {
    now = t;
    let beat; // -1 (down) .. 1 (up)
    let amp;
    if (mode === 'glide') {
      // long glides with the wings spread, a short burst of beats every few seconds
      const g = (t - burstAt);
      const inBurst = g >= 0 && g < 0.9;
      if (t > nextBurst) {
        burstAt = t;
        nextBurst = t + 2.6 + Math.random() * 1.8;
      }
      beat = inBurst ? Math.sin(g * 15) : Math.sin(t * 1.6) * 0.12;
      amp = inBurst ? 0.85 : 1;
    } else {
      beat = Math.sin(t * 15);
      amp = 0.9;
    }
    const lift = 0.06; // wings held slightly up (a gentle V)
    wings.forEach(({ shoulder, wrist, s }) => {
      shoulder.rotation.z = s * (lift + beat * amp * 0.6);
      // the hand trails the arm: bends down on the upstroke, up on the downstroke
      wrist.rotation.z = s * (-beat * amp * 0.3 + 0.04);
      shoulder.rotation.x = -0.42 - beat * 0.08; // leading edge up: the wing's top shows from behind
    });
    bird.position.y = -beat * 0.06 * amp;
    bird.rotation.x = 0.06 + beat * 0.03;
    tail.rotation.x = -0.38 + Math.sin(t * 2.3) * 0.05; // fanned tail tipped up, so it shows from behind
    head.rotation.y = Math.sin(t * 0.9) * 0.18;
    head.rotation.x = -0.05 + Math.sin(t * 1.3) * 0.04;
    if (lamp) lamp.material.color.setHSL(0.13, 1, 0.82 + Math.sin(t * 9) * 0.04);
    if (crown) crown.rotation.y = Math.sin(t * 0.8) * 0.08;
  }

  return {
    root,
    update,
    setMode(m) {
      mode = m === 'glide' ? 'glide' : 'hover';
    },
    // a tap on the pet: a quick burst of wingbeats
    hop() {
      burstAt = now;
    },
    chirp() {},
  };
}
