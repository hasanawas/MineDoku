// Painted canvas textures shared by the 3D scenes: stone, gravel and timber.
// Greyscale-ish so instance or material colours can tint them per layer.
import * as THREE from 'three';

function rng(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}
function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}
function finish(c, repeat, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const cache = {};

// Mottled stone with darker seams and a few glinting mineral flecks.
export function rockTexture({ base = '#6b5442', light = '150,120,95', dark = '35,24,16', repeat = [1, 1], seed = 9 } = {}) {
  const key = `rock${base}${seed}`;
  if (!cache[key]) {
    const S = 256;
    const [c, g] = canvas(S);
    g.fillStyle = base;
    g.fillRect(0, 0, S, S);
    const r = rng(seed);
    for (let i = 0; i < 360; i++) {
      const x = r() * S;
      const y = r() * S;
      const rad = 6 + r() * 34;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      const v = r() < 0.5 ? dark : light;
      gr.addColorStop(0, `rgba(${v},${0.12 + r() * 0.18})`);
      gr.addColorStop(1, `rgba(${v},0)`);
      g.fillStyle = gr;
      // draw wrapped so the texture tiles without seams
      for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) g.fillRect(x - rad + dx, y - rad + dy, rad * 2, rad * 2);
    }
    g.strokeStyle = 'rgba(20,12,8,0.3)';
    for (let i = 0; i < 9; i++) {
      g.lineWidth = 0.6 + r() * 1.4;
      g.beginPath();
      let x = r() * S;
      let y = r() * S;
      g.moveTo(x, y);
      for (let k = 0; k < 6; k++) {
        x += (r() - 0.5) * 40;
        y += (r() - 0.3) * 30;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    for (let i = 0; i < 150; i++) {
      g.fillStyle = r() < 0.15 ? 'rgba(255,205,90,0.85)' : 'rgba(230,220,200,0.3)';
      g.fillRect(r() * S, r() * S, 1.6, 1.6);
    }
    cache[key] = c;
  }
  return finish(cache[key], repeat);
}

// Loose gravel: lots of small pebbles with highlights and shadows.
export function gravelTexture(repeat = [1, 1]) {
  if (!cache.gravel) {
    const S = 256;
    const [c, g] = canvas(S);
    g.fillStyle = '#3a2f26';
    g.fillRect(0, 0, S, S);
    const r = rng(31);
    for (let i = 0; i < 1400; i++) {
      const x = r() * S;
      const y = r() * S;
      const rad = 1 + r() * 4;
      const v = 60 + r() * 90;
      g.fillStyle = `rgb(${v * 1.05},${v * 0.9},${v * 0.75})`;
      g.beginPath();
      g.ellipse(x, y, rad, rad * (0.6 + r() * 0.4), r() * 3, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255,240,220,0.18)';
      g.fillRect(x - rad * 0.4, y - rad * 0.5, rad * 0.5, rad * 0.3);
    }
    cache.gravel = c;
  }
  return finish(cache.gravel, repeat);
}

// Rough-sawn timber: long grain lines, a few knots, darker ends.
export function timberTexture(repeat = [1, 1]) {
  if (!cache.timber) {
    const [c, g] = canvas(128, 512);
    const grd = g.createLinearGradient(0, 0, 128, 0);
    grd.addColorStop(0, '#5a3820');
    grd.addColorStop(0.5, '#7a4e2c');
    grd.addColorStop(1, '#5a3820');
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 512);
    const r = rng(5);
    for (let i = 0; i < 70; i++) {
      g.strokeStyle = `rgba(${r() < 0.6 ? '30,16,8' : '170,110,60'},${0.12 + r() * 0.25})`;
      g.lineWidth = 0.8 + r() * 2.2;
      g.beginPath();
      const x = r() * 128;
      g.moveTo(x, 0);
      g.bezierCurveTo(x + (r() - 0.5) * 14, 170, x + (r() - 0.5) * 14, 340, x + (r() - 0.5) * 10, 512);
      g.stroke();
    }
    for (let i = 0; i < 4; i++) {
      const x = 20 + r() * 88;
      const y = r() * 512;
      const gr = g.createRadialGradient(x, y, 0, x, y, 9);
      gr.addColorStop(0, 'rgba(25,12,5,0.8)');
      gr.addColorStop(1, 'rgba(25,12,5,0)');
      g.fillStyle = gr;
      g.beginPath();
      g.ellipse(x, y, 7, 12, 0, 0, Math.PI * 2);
      g.fill();
    }
    cache.timber = c;
  }
  return finish(cache.timber, repeat);
}

// ---- Treasure vault (Hasan 2026-12-09: "as realistic as possible") ----
// Each returns { map, bump, rough }: colour, height (for bumpMap) and a
// roughness map, so stone, wood and metal catch the light unevenly like the
// real thing instead of looking like smooth plastic.
function noiseFill(g, w, h, r, alpha, size = 1.5, tone = '0,0,0') {
  for (let i = 0; i < (w * h) / 6; i++) {
    g.fillStyle = `rgba(${r() < 0.5 ? tone : '255,255,255'},${r() * alpha})`;
    g.fillRect(r() * w, r() * h, size, size);
  }
}

// Large worn flagstones with dark mortar joints, chips and scuffs.
export function flagstoneTextures(repeat = [1, 1]) {
  if (!cache.flag) {
    const S = 512;
    const [c, g] = canvas(S);
    const [hc, h] = canvas(S);
    const [rc, rg] = canvas(S);
    const r = rng(31);
    g.fillStyle = '#4a3c31';
    g.fillRect(0, 0, S, S);
    h.fillStyle = '#444';
    h.fillRect(0, 0, S, S);
    rg.fillStyle = '#fff';
    rg.fillRect(0, 0, S, S);
    // Rows of slabs of varied widths (they wrap, so the edges match).
    const rows = 4;
    for (let y = 0; y < rows; y++) {
      let x = -r() * 120;
      const top = (y * S) / rows;
      while (x < S) {
        const w = 90 + r() * 110;
        const inset = 3;
        const shade = 70 + r() * 40;
        const tint = `rgb(${shade + 18},${shade + 6},${shade - 6})`;
        for (const dx of [0, -S, S]) {
          g.fillStyle = tint;
          g.fillRect(x + dx + inset, top + inset, w - inset * 2, S / rows - inset * 2);
          const hv = 150 + r() * 70;
          h.fillStyle = `rgb(${hv},${hv},${hv})`;
          h.fillRect(x + dx + inset, top + inset, w - inset * 2, S / rows - inset * 2);
          rg.fillStyle = `rgb(${190 + r() * 50},${190 + r() * 50},${190 + r() * 50})`;
          rg.fillRect(x + dx + inset, top + inset, w - inset * 2, S / rows - inset * 2);
        }
        x += w;
      }
    }
    // Mottling, scuffs and chipped corners.
    for (let i = 0; i < 900; i++) {
      const x = r() * S;
      const y = r() * S;
      const rad = 2 + r() * 14;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      const dark = r() < 0.6;
      gr.addColorStop(0, dark ? 'rgba(20,14,10,0.22)' : 'rgba(200,180,150,0.12)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    noiseFill(g, S, S, r, 0.18);
    noiseFill(h, S, S, r, 0.25);
    // Polished, worn patches (less rough where feet have gone).
    for (let i = 0; i < 40; i++) {
      const x = r() * S;
      const y = r() * S;
      const rad = 20 + r() * 50;
      const gr = rg.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(90,90,90,0.5)');
      gr.addColorStop(1, 'rgba(90,90,90,0)');
      rg.fillStyle = gr;
      rg.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    cache.flag = { c, hc, rc };
  }
  const { c, hc, rc } = cache.flag;
  return { map: finish(c, repeat), bump: finish(hc, repeat, false), rough: finish(rc, repeat, false) };
}

// Squared stone blocks laid in courses, for the vault walls and ceiling.
export function stoneBlockTextures(repeat = [1, 1]) {
  if (!cache.block) {
    const S = 512;
    const [c, g] = canvas(S);
    const [hc, h] = canvas(S);
    const r = rng(77);
    g.fillStyle = '#1e1712';
    g.fillRect(0, 0, S, S);
    h.fillStyle = '#000';
    h.fillRect(0, 0, S, S);
    const rows = 6;
    const bh = S / rows;
    for (let y = 0; y < rows; y++) {
      const bw = S / 3;
      const off = (y % 2) * bw * 0.5 + (r() - 0.5) * 20;
      for (let k = -1; k < 4; k++) {
        const x = off + k * bw;
        const shade = 62 + r() * 46;
        g.fillStyle = `rgb(${shade + 14},${shade + 4},${shade - 8})`;
        g.fillRect(x + 4, y * bh + 4, bw - 8, bh - 8);
        // A slight bulge: lighter in the middle of each block.
        const hg = h.createRadialGradient(x + bw / 2, y * bh + bh / 2, 4, x + bw / 2, y * bh + bh / 2, bw * 0.6);
        hg.addColorStop(0, 'rgb(230,230,230)');
        hg.addColorStop(1, 'rgb(150,150,150)');
        h.fillStyle = hg;
        h.fillRect(x + 4, y * bh + 4, bw - 8, bh - 8);
      }
    }
    for (let i = 0; i < 700; i++) {
      const x = r() * S;
      const y = r() * S;
      const rad = 3 + r() * 16;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, r() < 0.7 ? 'rgba(15,10,6,0.25)' : 'rgba(190,160,120,0.12)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    noiseFill(g, S, S, r, 0.2);
    noiseFill(h, S, S, r, 0.35);
    cache.block = { c, hc };
  }
  const { c, hc } = cache.block;
  return { map: finish(c, repeat), bump: finish(hc, repeat, false) };
}

// Fine scratches and wear for metal: a roughness map (white = rough).
export function scratchTexture(repeat = [1, 1], base = 110) {
  const key = `scratch${base}`;
  if (!cache[key]) {
    const S = 256;
    const [c, g] = canvas(S);
    const r = rng(base + 3);
    g.fillStyle = `rgb(${base},${base},${base})`;
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 60; i++) {
      const x = r() * S;
      const y = r() * S;
      const rad = 10 + r() * 40;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      const v = r() < 0.5 ? 40 : 200;
      gr.addColorStop(0, `rgba(${v},${v},${v},0.25)`);
      gr.addColorStop(1, `rgba(${v},${v},${v},0)`);
      g.fillStyle = gr;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    g.lineCap = 'round';
    for (let i = 0; i < 260; i++) {
      const v = r() < 0.7 ? 235 : 30;
      g.strokeStyle = `rgba(${v},${v},${v},${0.15 + r() * 0.35})`;
      g.lineWidth = 0.4 + r() * 0.9;
      const x = r() * S;
      const y = r() * S;
      const a = r() * Math.PI;
      const len = 4 + r() * 30;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
      g.stroke();
    }
    cache[key] = c;
  }
  return finish(cache[key], repeat, false);
}

// Old oak boards for the chest: dark grain, knots and wear on the edges.
export function oakTextures(repeat = [1, 1]) {
  if (!cache.oak) {
    const W = 256;
    const H = 512;
    const [c, g] = canvas(W, H);
    const [rc, rg] = canvas(W, H);
    const r = rng(19);
    const grd = g.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, '#4a2c18');
    grd.addColorStop(0.5, '#5c381f');
    grd.addColorStop(1, '#46291a');
    g.fillStyle = grd;
    g.fillRect(0, 0, W, H);
    rg.fillStyle = 'rgb(175,175,175)';
    rg.fillRect(0, 0, W, H);
    for (let i = 0; i < 160; i++) {
      const dark = r() < 0.65;
      g.strokeStyle = `rgba(${dark ? '22,12,6' : '140,92,52'},${0.1 + r() * 0.3})`;
      g.lineWidth = 0.6 + r() * 2.4;
      const y = r() * H;
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(W * 0.33, y + (r() - 0.5) * 16, W * 0.66, y + (r() - 0.5) * 16, W, y + (r() - 0.5) * 8);
      g.stroke();
      rg.strokeStyle = `rgba(${dark ? 230 : 120},${dark ? 230 : 120},${dark ? 230 : 120},0.25)`;
      rg.lineWidth = g.lineWidth;
      rg.beginPath();
      rg.moveTo(0, y);
      rg.lineTo(W, y);
      rg.stroke();
    }
    for (let i = 0; i < 3; i++) {
      const x = 30 + r() * (W - 60);
      const y = 40 + r() * (H - 80);
      for (let k = 6; k > 0; k--) {
        g.strokeStyle = `rgba(20,10,4,${0.12 + k * 0.05})`;
        g.lineWidth = 1.2;
        g.beginPath();
        g.ellipse(x, y, k * 4, k * 2.2, 0, 0, Math.PI * 2);
        g.stroke();
      }
    }
    noiseFill(g, W, H, r, 0.15);
    cache.oak = { c, rc };
  }
  const { c, rc } = cache.oak;
  return { map: finish(c, repeat), rough: finish(rc, repeat, false) };
}
