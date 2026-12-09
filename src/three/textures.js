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
