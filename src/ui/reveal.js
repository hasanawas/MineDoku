// The reward moment, so a prize never just "appears" in the wallet: a box
// (treasure chest, boss chest, gift, egg, cart, trophy...) drops in under
// turning light rays, shakes, bursts open with a flash, and the prizes pop out
// one by one, counting up. Collect sends them flying up to the wallet.
// Optionally an AD ×2 button doubles them first.
//
//   await revealReward({ title, box, pay, double })
//     box:    'chest' | 'boss' | 'gift' | 'egg' | 'cart' | 'trophy' | 'flag' | 'token' | 'wheel'
//     pay:    { gold, diamonds, compasses, maps, treasure, fragment, title }
//     double: async () => true if a rewarded ad was watched (the caller pays the extra)
let ctx = null;
export function setupReveal(c) {
  ctx = c;
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// Boxes drawn with a separate lid, so the lid can fly off.
const LIDDED = {
  chest: {
    base: '<path d="M10 52h100v46a6 6 0 0 1-6 6H16a6 6 0 0 1-6-6z" fill="#b8692e" stroke="#3a2412" stroke-width="5" stroke-linejoin="round"/><path d="M10 60h100" stroke="#ffd23f" stroke-width="7"/><path d="M30 52v54M90 52v54" stroke="#ffd23f" stroke-width="6"/><rect x="50" y="54" width="20" height="22" rx="4" fill="#ffd23f" stroke="#3a2412" stroke-width="4"/><circle cx="60" cy="66" r="3.5" fill="#3a2412"/>',
    lid: '<path d="M10 54V44a30 30 0 0 1 30-30h40a30 30 0 0 1 30 30v10z" fill="#d88a3e" stroke="#3a2412" stroke-width="5" stroke-linejoin="round"/><path d="M30 16v38M90 16v38" stroke="#ffd23f" stroke-width="6"/><path d="M22 30q20-12 40-10" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".45" fill="none"/>',
  },
  boss: {
    base: '<path d="M8 52h104v46a6 6 0 0 1-6 6H14a6 6 0 0 1-6-6z" fill="#4a2a6a" stroke="#1a0a2a" stroke-width="5" stroke-linejoin="round"/><path d="M8 60h104" stroke="#ffd23f" stroke-width="7"/><path d="M28 52v54M92 52v54" stroke="#ffd23f" stroke-width="6"/><path d="M60 64l10 8-10 14-10-14z" fill="#ff3b5c" stroke="#1a0a2a" stroke-width="3.5" stroke-linejoin="round"/>',
    lid: '<path d="M8 54V44a30 30 0 0 1 30-30h44a30 30 0 0 1 30 30v10z" fill="#6a3a9a" stroke="#1a0a2a" stroke-width="5" stroke-linejoin="round"/><path d="M28 16v38M92 16v38" stroke="#ffd23f" stroke-width="6"/><path d="M48 12l6-10 6 8 6-8 6 10z" fill="#ffd23f" stroke="#1a0a2a" stroke-width="3" stroke-linejoin="round"/><path d="M22 30q20-12 40-10" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".35" fill="none"/>',
  },
  gift: {
    base: '<rect x="16" y="50" width="88" height="56" rx="7" fill="#ff5a8a" stroke="#3a2412" stroke-width="5"/><path d="M60 50v56" stroke="#ffd23f" stroke-width="14"/><path d="M60 50v56" stroke="#3a2412" stroke-width="2" opacity=".25"/>',
    lid: '<rect x="8" y="34" width="104" height="20" rx="5" fill="#ff7aa5" stroke="#3a2412" stroke-width="5"/><path d="M60 34v20" stroke="#ffd23f" stroke-width="14"/><path d="M60 34c-10-22-34-22-28-8 3 7 16 8 28 8zM60 34c10-22 34-22 28-8-3 7-16 8-28 8z" fill="#ffd23f" stroke="#3a2412" stroke-width="4.5" stroke-linejoin="round"/>',
  },
  egg: {
    base: '<path d="M18 66c0 26 18 42 42 42s42-16 42-42z" fill="#ffd23f" stroke="#3a2412" stroke-width="5" stroke-linejoin="round"/><path d="M18 66l10-8 10 8 10-8 12 8 12-8 10 8 10-8 10 8" fill="none" stroke="#3a2412" stroke-width="4" stroke-linejoin="round"/>',
    lid: '<path d="M18 66C18 38 36 10 60 10s42 28 42 56l-10-8-10 8-10-8-12 8-12-8-10 8-10-8z" fill="#ffe27a" stroke="#3a2412" stroke-width="5" stroke-linejoin="round"/><path d="M38 34c4-10 10-16 16-18" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".8" fill="none"/>',
  },
};
// Boxes that burst open instead (a flash replaces them).
const SOLID = {
  cart: '<path d="M30 30c6-8 16-6 20 0 6-8 18-8 22 0 6-6 16-2 16 6H26c0-2 2-4 4-6z" fill="#ffc83a" stroke="#3a2412" stroke-width="4"/><path d="M60 14l8 8-8 10-8-10z" fill="#7fd6ff" stroke="#0d3e6a" stroke-width="3"/><path d="M8 36h104l-12 44H20z" fill="#7a4a28" stroke="#3a2412" stroke-width="5" stroke-linejoin="round"/><path d="M14 52h92" stroke="#5a3418" stroke-width="4"/><circle cx="36" cy="88" r="11" fill="#555c63" stroke="#2a2f35" stroke-width="5"/><circle cx="84" cy="88" r="11" fill="#555c63" stroke="#2a2f35" stroke-width="5"/><text x="60" y="72" text-anchor="middle" font-family="Lilita One, sans-serif" font-size="26" fill="#ffd23f" stroke="#3a2412" stroke-width="2" paint-order="stroke">?</text>',
  trophy: '<path d="M34 10h52v32a26 26 0 0 1-52 0z" fill="#ffc83a" stroke="#3a2412" stroke-width="5" stroke-linejoin="round"/><path d="M34 18H18a16 16 0 0 0 18 26M86 18h16a16 16 0 0 1-18 26" fill="none" stroke="#3a2412" stroke-width="5"/><path d="M60 68v14" stroke="#3a2412" stroke-width="7"/><path d="M36 104h48v-10a8 8 0 0 0-8-8H44a8 8 0 0 0-8 8z" fill="#b8692e" stroke="#3a2412" stroke-width="5" stroke-linejoin="round"/><path d="M48 20v22" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".6"/>',
  flag: '<path d="M30 110V12" stroke="#3a2412" stroke-width="7" stroke-linecap="round"/><path d="M32 14h64l-14 20 14 20H32z" fill="#4ec3ff" stroke="#3a2412" stroke-width="5" stroke-linejoin="round"/><path d="M56 24l4 8 8 1-6 6 2 8-8-4-8 4 2-8-6-6 8-1z" fill="#fff4dd"/>',
  token: '<circle cx="60" cy="60" r="46" fill="var(--tok, #9ee7ff)" stroke="#3a2412" stroke-width="6"/><circle cx="60" cy="60" r="32" fill="none" stroke="#fff" stroke-width="4" opacity=".55"/><path d="M60 28l8 19 20 2-15 13 5 20-18-11-18 11 5-20-15-13 20-2z" fill="#fff" stroke="#3a2412" stroke-width="4" stroke-linejoin="round"/>',
  wheel: '<circle cx="60" cy="62" r="46" fill="#fff4dd" stroke="#3a2412" stroke-width="6"/><path d="M60 62V16a46 46 0 0 1 40 23z" fill="#ff5a4e"/><path d="M60 62l40-23a46 46 0 0 1 0 46z" fill="#ffd23f"/><path d="M60 62l40 23a46 46 0 0 1-40 23z" fill="#4ec3ff"/><path d="M60 62v46a46 46 0 0 1-40-23z" fill="#7be08a"/><path d="M60 62L20 85a46 46 0 0 1 0-46z" fill="#b48bff"/><path d="M60 62L20 39a46 46 0 0 1 40-23z" fill="#ff9a3c"/><circle cx="60" cy="62" r="46" fill="none" stroke="#3a2412" stroke-width="6"/><circle cx="60" cy="62" r="9" fill="#ffd23f" stroke="#3a2412" stroke-width="5"/>',
};

function boxSvg(box) {
  if (LIDDED[box]) {
    const b = LIDDED[box];
    const top = box === 'egg' ? 66 : box === 'gift' ? 50 : 52;
    const glow = `<defs><linearGradient id="rvBeam" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff6c8" stop-opacity=".95"/><stop offset="1" stop-color="#ffd23f" stop-opacity="0"/></linearGradient><radialGradient id="rvHole"><stop offset="0" stop-color="#fff8d0"/><stop offset=".55" stop-color="#ffc83a"/><stop offset="1" stop-color="#7a3a10"/></radialGradient></defs>`
      + `<g class="rv-glow"><path d="M26 ${top}L2 -40h116L94 ${top}z" fill="url(#rvBeam)"/></g>`;
    const hole = `<ellipse class="rv-hole" cx="60" cy="${top}" rx="${box === 'gift' ? 42 : 46}" ry="8" fill="url(#rvHole)" stroke="#3a2412" stroke-width="4"/>`;
    return `<svg class="rv-box" viewBox="0 0 120 112">${glow}<g class="rv-base">${b.base}${hole}</g><g class="rv-lid">${b.lid}</g></svg>`;
  }
  return `<svg class="rv-box solid" viewBox="0 0 120 112">${SOLID[box] || SOLID.trophy}</svg>`;
}

function prizes(pay) {
  const out = [];
  const icon = (k) => `<span class="item-icon">${ctx.icons[k]}</span>`;
  if (pay.gold) out.push({ key: 'gold', html: icon('gold'), n: pay.gold, label: 'gold' });
  if (pay.diamonds) out.push({ key: 'diamonds', html: icon('diamond'), n: pay.diamonds, label: pay.diamonds > 1 ? 'diamonds' : 'diamond' });
  if (pay.compasses) out.push({ key: 'compasses', html: icon('compass'), n: pay.compasses, label: pay.compasses > 1 ? 'Compasses' : 'Compass' });
  if (pay.maps) out.push({ key: 'maps', html: icon('map'), n: pay.maps, label: pay.maps > 1 ? 'Treasure Maps' : 'Treasure Map' });
  if (pay.treasure) out.push({ key: 'treasure', html: `<img src="${ctx.artUrl(pay.treasure)}" alt="" />`, n: 1, label: ctx.treasureName(pay.treasure), rare: true });
  if (pay.fragment) out.push({ key: 'fragment', html: `<img src="${ctx.artUrl(pay.fragment)}" alt="" />`, n: 1, label: 'Mythical fragment', rare: true });
  if (pay.title) out.push({ key: 'title', html: '<span class="rv-title-ic">★</span>', n: 0, label: `Title: ${pay.title}`, rare: true });
  return out;
}

let busy = Promise.resolve();
export function revealReward(opts) {
  // one at a time, in order
  busy = busy.then(() => show(opts)).catch(() => {});
  return busy;
}

function show({ title = 'Reward!', box = 'chest', pay = {}, double = null, color = '' }) {
  return new Promise((resolve) => {
    if (ctx.modal.open) ctx.modal.close();
    // The wallet shows the old amount until the prizes land in it.
    if (ctx.wallet) {
      const w = ctx.wallet();
      const hold = (id, v) => document.querySelectorAll(`[id="${id}"]`).forEach((n) => (n.textContent = Math.max(0, v)));
      if (pay.gold) hold('w-gold', w.gold - pay.gold);
      if (pay.diamonds) hold('w-diamonds', w.diamonds - pay.diamonds);
    }
    const calm = ctx.calm();
    const el = document.createElement('div');
    el.className = `reveal rv-${box}`;
    if (color) el.style.setProperty('--tok', color);
    const sparks = Array.from({ length: 16 }, (_, k) => `<i class="rv-spark" style="--a:${(k / 16) * 360}deg;--d:${90 + (k % 4) * 30}px;--t:${(k % 5) * 40}ms"></i>`).join('');
    el.innerHTML = `
      <div class="rv-rays"></div>
      <h2 class="rv-head"><span>${esc(title)}</span></h2>
      <div class="rv-stage">${boxSvg(box)}<div class="rv-flash"></div>${sparks}</div>
      <p class="rv-hint">Tap to open!</p>
      <ul class="rv-prizes"></ul>
      <div class="rv-actions"></div>`;
    document.body.appendChild(el);
    ctx.play('roll');
    let opened = false;
    let list = prizes(pay);

    const renderPrizes = (counting) => {
      const ul = el.querySelector('.rv-prizes');
      ul.innerHTML = list
        .map((p, k) => `<li class="rv-prize ${p.rare ? 'rare' : ''}" style="--k:${k}" data-key="${p.key}"><span class="rv-pic">${p.html}</span><b data-to="${p.n}">${p.n ? (counting ? '+0' : `+${p.n}`) : ''}</b><span class="rv-label">${esc(p.label)}</span></li>`)
        .join('');
      if (!counting) return;
      ul.querySelectorAll('b[data-to]').forEach((b, k) => {
        const to = Number(b.dataset.to);
        if (!to) return;
        const start = performance.now() + 250 + k * 220;
        const dur = calm ? 0 : Math.min(1100, 300 + to * 4);
        let last = 0;
        const step = (now) => {
          if (!b.isConnected) return;
          const t = dur ? Math.min(1, Math.max(0, (now - start) / dur)) : 1;
          b.textContent = `+${Math.round(to * (1 - Math.pow(1 - t, 3)))}`;
          if (t > 0 && t < 1 && now - last > 80) {
            last = now;
            ctx.play('coin');
          }
          if (t < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
    };

    const finish = async () => {
      // the prizes fly up to the wallet in the top bar
      const wallet = document.getElementById('top-wallet');
      const to = wallet?.getBoundingClientRect();
      if (to && !calm) {
        el.querySelectorAll('.rv-prize .rv-pic').forEach((pic, k) => {
          const r = pic.getBoundingClientRect();
          const fly = pic.cloneNode(true);
          fly.className = 'rv-fly';
          fly.style.left = `${r.left}px`;
          fly.style.top = `${r.top}px`;
          fly.style.width = `${r.width}px`;
          fly.style.height = `${r.height}px`;
          fly.style.setProperty('--dx', `${to.left + to.width / 2 - r.left - r.width / 2}px`);
          fly.style.setProperty('--dy', `${to.top + to.height / 2 - r.top - r.height / 2}px`);
          fly.style.animationDelay = `${k * 90}ms`;
          document.body.appendChild(fly);
          setTimeout(() => fly.remove(), 900 + k * 90);
        });
        el.classList.add('out');
        setTimeout(() => ctx.play('reward'), 650);
        await new Promise((r) => setTimeout(r, 750));
      }
      el.remove();
      ctx.refreshWallet();
      resolve();
    };

    const showActions = () => {
      const actions = el.querySelector('.rv-actions');
      actions.innerHTML = `
        ${double && ctx.adsEnabled() ? '<button class="rv-double" data-rv="double"><span class="rw-ad-tag">AD</span>Double it!</button>' : ''}
        <button class="primary rv-collect" data-rv="collect">Collect</button>`;
      actions.querySelector('[data-rv="collect"]').addEventListener('click', finish, { once: true });
      actions.querySelector('[data-rv="double"]')?.addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        btn.disabled = true;
        const ok = await double();
        if (!ok) {
          btn.disabled = false;
          return;
        }
        btn.remove();
        list = list.map((p) => (p.n && ['gold', 'diamonds', 'compasses', 'maps'].includes(p.key) ? { ...p, n: p.n * 2 } : p));
        el.classList.add('doubled');
        ctx.play('win');
        renderPrizes(true);
      });
      actions.querySelector('.rv-collect').focus();
    };

    const open = () => {
      if (opened) return;
      opened = true;
      el.classList.add('opening');
      ctx.play('blast');
      setTimeout(() => {
        el.classList.add('open');
        ctx.play('win');
        renderPrizes(true);
        setTimeout(showActions, calm ? 0 : 500 + list.length * 220);
      }, calm ? 0 : 650);
    };
    // Tap to open (it opens itself after a moment anyway).
    el.querySelector('.rv-stage').addEventListener('click', open);
    el.querySelector('.rv-hint').addEventListener('click', open);
    setTimeout(open, calm ? 50 : 2600);
  });
}
