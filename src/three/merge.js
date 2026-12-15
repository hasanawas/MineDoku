// Draw-call saver for still parts. Every mesh is one draw call, and on budget
// phones the cost of a frame is mostly the number of calls, not the pixels.
// mergeStatic(group) bakes the group's still meshes into one mesh per material
// (positions taken relative to the group), so a station's posts, beam, braces,
// straps and bolts draw in a couple of calls instead of a dozen.
import * as THREE from 'three';

const NAMES = ['position', 'normal', 'uv'];

function prepared(geo, matrix) {
  const g = geo.clone();
  g.applyMatrix4(matrix);
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  if (!g.index) {
    const n = g.attributes.position.count;
    const idx = new Uint32Array(n);
    for (let i = 0; i < n; i++) idx[i] = i;
    g.setIndex(new THREE.BufferAttribute(idx, 1));
  }
  return g;
}

function concat(geos) {
  const out = new THREE.BufferGeometry();
  let verts = 0;
  for (const g of geos) verts += g.attributes.position.count;
  for (const name of NAMES) {
    const size = geos[0].attributes[name].itemSize;
    const arr = new Float32Array(verts * size);
    let o = 0;
    for (const g of geos) {
      const a = g.attributes[name];
      for (let i = 0; i < a.count; i++) for (let k = 0; k < size; k++) arr[o++] = a.getComponent(i, k);
    }
    out.setAttribute(name, new THREE.BufferAttribute(arr, size));
  }
  let total = 0;
  for (const g of geos) total += g.index.count;
  const idx = verts > 65535 ? new Uint32Array(total) : new Uint16Array(total);
  let o = 0;
  let base = 0;
  for (const g of geos) {
    for (let i = 0; i < g.index.count; i++) idx[o++] = g.index.getX(i) + base;
    base += g.attributes.position.count;
  }
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.computeBoundingSphere();
  return out;
}

// Meshes that move, change or are switched on and off on their own must not be
// merged: pass them in `keep`, or they are skipped if they are instanced,
// skinned, multi-material or have morph targets.
export function mergeStatic(group, { keep = [] } = {}) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const byMat = new Map();
  const victims = [];
  group.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || o.geometry.morphAttributes?.position) return;
    if (keep.includes(o) || o.children.length) return;
    for (let p = o.parent; p && p !== group; p = p.parent) if (keep.includes(p) || !p.visible) return;
    if (!o.visible) return;
    const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    const key = o.material.uuid;
    if (!byMat.has(key)) byMat.set(key, { material: o.material, geos: [], cast: false, receive: false, order: o.renderOrder });
    const e = byMat.get(key);
    e.geos.push(prepared(o.geometry, m));
    e.cast ||= o.castShadow;
    e.receive ||= o.receiveShadow;
    victims.push(o);
  });
  for (const e of byMat.values()) if (e.geos.length < 2) victims.splice(victims.findIndex((v) => v.material === e.material), 1);
  for (const o of victims) {
    o.parent.remove(o);
    o.geometry.dispose();
  }
  for (const e of byMat.values()) {
    if (e.geos.length < 2) {
      e.geos.forEach((g) => g.dispose());
      continue;
    }
    const mesh = new THREE.Mesh(concat(e.geos), e.material);
    e.geos.forEach((g) => g.dispose());
    mesh.castShadow = e.cast;
    mesh.receiveShadow = e.receive;
    mesh.renderOrder = e.order;
    group.add(mesh);
  }
  return group;
}
