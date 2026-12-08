// The sign-in pop-up: email -> 6-digit code -> (new players) pick a username.
// One flow for new and returning players, no passwords.
import {
  sendCode,
  verifyCode,
  needsUsername,
  freeSuggestion,
  suggestUsername,
  usernameAvailable,
  validUsername,
  withDigits,
  setUsername,
  playAsGuest,
  getCurrentUser,
} from '../services/auth.js';
import { play } from '../services/sound.js';

const CODE_LENGTH = 6;
const RESEND_SECONDS = 60;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const MAIL_ICON = `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="5" y="11" width="38" height="27" rx="5" fill="#fff4dd" stroke="#2a1608" stroke-width="3"/><path d="M7 14l17 13 17-13" fill="none" stroke="#2a1608" stroke-width="3" stroke-linejoin="round"/><path d="M36 4l2 4 4 1-4 2-2 4-2-4-4-2 4-1z" fill="#ffd25a" stroke="#2a1608" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
const HELMET_ICON = `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 32a16 16 0 0 1 32 0z" fill="#ffc93a" stroke="#2a1608" stroke-width="3" stroke-linejoin="round"/><path d="M4 32h40v5H4z" fill="#e8a524" stroke="#2a1608" stroke-width="3" stroke-linejoin="round"/><circle cx="24" cy="22" r="5.5" fill="#fff6c8" stroke="#2a1608" stroke-width="2.6"/><path d="M24 8v8" stroke="#2a1608" stroke-width="3"/></svg>`;

let dialog = null;
let state = null; // { email, required, onDone, resendAt, timer }

function getDialog() {
  if (dialog) return dialog;
  dialog = document.createElement('dialog');
  dialog.id = 'auth';
  dialog.className = 'sheet auth-sheet';
  dialog.setAttribute('aria-label', 'Sign in');
  // While sign-in is required, Esc / back can't close it (use "Play as guest").
  dialog.addEventListener('cancel', (e) => {
    if (state?.required) e.preventDefault();
  });
  dialog.addEventListener('close', () => clearInterval(state?.timer));
  dialog.addEventListener('submit', onSubmit);
  dialog.addEventListener('click', onClick);
  dialog.addEventListener('input', onInput);
  document.body.appendChild(dialog);
  return dialog;
}

// opts.required: shown at launch, no close button (only "Play as guest").
// opts.onDone(user): called once signed in with a username.
export function openAuth({ required = false, onDone = () => {} } = {}) {
  state = { email: '', required, onDone, resendAt: 0, timer: 0 };
  const d = getDialog();
  if (needsUsername()) showName();
  else showEmail();
  if (!d.open) d.showModal();
}

function render(html) {
  clearInterval(state.timer);
  dialog.innerHTML = `${state.required ? '' : '<button class="auth-x ghost" type="button" data-auth="close" aria-label="Close">✕</button>'}${html}`;
  const first = dialog.querySelector('input');
  if (first) requestAnimationFrame(() => first.focus());
}

// ---------- Step 1: email ----------
function showEmail(error = '') {
  render(`
    <div class="auth-logo"><img src="src/assets/logo-icon.svg" alt="" width="64" height="64" /></div>
    <h2>Save your mine</h2>
    <p class="muted auth-lead">Sign in to keep your gold, gems and levels safe on every phone.</p>
    <form class="auth-form" data-step="email" novalidate>
      <label class="auth-field">
        <span class="sr">Email</span>
        <input type="email" name="email" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false"
          placeholder="you@email.com" value="${esc(state.email)}" required />
      </label>
      <p class="auth-error" role="alert">${esc(error)}</p>
      <button class="primary auth-go" type="submit">Send my code</button>
    </form>
    <p class="muted auth-small">No password. We email you a 6-digit code.</p>
    ${state.required ? '<button class="ghost auth-guest" type="button" data-auth="guest">Play as guest</button>' : ''}`);
}

// ---------- Step 2: the code ----------
function showCode(error = '') {
  const boxes = Array.from({ length: CODE_LENGTH }, () => '<i></i>').join('');
  render(`
    <div class="auth-icon">${MAIL_ICON}</div>
    <h2>Check your email</h2>
    <p class="muted auth-lead">We sent a 6-digit code to<br /><b class="auth-email">${esc(state.email)}</b></p>
    <form class="auth-form" data-step="code" novalidate>
      <label class="auth-code">
        <span class="sr">6-digit code</span>
        <input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]*" maxlength="${CODE_LENGTH}" />
        <span class="code-boxes" aria-hidden="true">${boxes}</span>
      </label>
      <p class="auth-error" role="alert">${esc(error)}</p>
      <button class="primary auth-go" type="submit" disabled>Dig in</button>
    </form>
    <div class="auth-row">
      <button class="ghost" type="button" data-auth="change">Change email</button>
      <button class="ghost" type="button" data-auth="resend" id="auth-resend"></button>
    </div>`);
  paintCode('');
  tickResend();
  state.timer = setInterval(tickResend, 1000);
}

function tickResend() {
  const b = dialog.querySelector('#auth-resend');
  if (!b) return;
  const left = Math.ceil((state.resendAt - Date.now()) / 1000);
  b.disabled = left > 0;
  b.textContent = left > 0 ? `Resend in ${left}s` : 'Resend code';
}

function paintCode(value) {
  const boxes = dialog.querySelectorAll('.code-boxes i');
  boxes.forEach((b, i) => {
    b.textContent = value[i] || '';
    b.classList.toggle('on', i === Math.min(value.length, CODE_LENGTH - 1));
    b.classList.toggle('full', Boolean(value[i]));
  });
  const go = dialog.querySelector('.auth-go');
  if (go) go.disabled = value.length !== CODE_LENGTH;
}

// ---------- Step 3: username ----------
let checkSeq = 0;
let checkTimer = 0;
function showName(error = '') {
  const email = getCurrentUser().email || state.email;
  const start = suggestUsername(email);
  render(`
    <div class="auth-icon">${HELMET_ICON}</div>
    <h2>Name your miner</h2>
    <p class="muted auth-lead">This is how other miners will see you.</p>
    <form class="auth-form" data-step="name" novalidate>
      <label class="auth-field auth-name">
        <span class="sr">Username</span>
        <input name="username" autocomplete="username" autocapitalize="off" spellcheck="false" maxlength="16" value="${esc(start)}" />
        <span class="name-badge" aria-hidden="true"></span>
      </label>
      <p class="auth-hint" id="name-hint" aria-live="polite">Checking...</p>
      <p class="auth-error" role="alert">${esc(error)}</p>
      <button class="primary auth-go" type="submit" disabled>Start digging</button>
    </form>`);
  // Swap in a free version of the suggestion (with digits if needed).
  const seq = ++checkSeq;
  freeSuggestion(email).then((name) => {
    const input = dialog.querySelector('input[name="username"]');
    if (seq !== checkSeq || !input || input.value !== start) return;
    input.value = name;
    checkName(name);
  });
}

function nameStatus(kind, text) {
  const hint = dialog.querySelector('#name-hint');
  const field = dialog.querySelector('.auth-name');
  if (!hint || !field) return;
  hint.innerHTML = text;
  hint.dataset.kind = kind;
  field.dataset.kind = kind;
  dialog.querySelector('.auth-go').disabled = kind !== 'ok';
}

function checkName(name) {
  clearTimeout(checkTimer);
  const seq = ++checkSeq;
  if (!validUsername(name)) {
    nameStatus('bad', name.length < 3 ? 'At least 3 letters or numbers' : 'Only letters, numbers and _');
    return;
  }
  nameStatus('wait', 'Checking...');
  checkTimer = setTimeout(async () => {
    try {
      const free = await usernameAvailable(name);
      if (seq !== checkSeq) return;
      if (free) nameStatus('ok', `<b>${esc(name)}</b> is free!`);
      else {
        const alt = withDigits(name);
        nameStatus('bad', `Taken. Try <button type="button" class="name-alt" data-auth="alt" data-name="${esc(alt)}">${esc(alt)}</button>`);
      }
    } catch (err) {
      if (seq === checkSeq) nameStatus('bad', esc(err.message));
    }
  }, 350);
}

// ---------- Events ----------
function onInput(e) {
  const t = e.target;
  if (t.name === 'code') {
    const v = t.value.replace(/\D/g, '').slice(0, CODE_LENGTH);
    t.value = v;
    paintCode(v);
    setError('');
    // All six digits in: check it straight away.
    if (v.length === CODE_LENGTH) dialog.querySelector('form').requestSubmit();
  } else if (t.name === 'username') {
    setError('');
    checkName(t.value.trim());
  } else if (t.name === 'email') setError('');
}

async function onClick(e) {
  const b = e.target.closest('[data-auth]');
  if (!b) return;
  const what = b.dataset.auth;
  if (what === 'close') dialog.close();
  else if (what === 'guest') {
    playAsGuest();
    dialog.close();
  } else if (what === 'change') showEmail();
  else if (what === 'resend') {
    b.disabled = true;
    try {
      await sendCode(state.email);
      state.resendAt = Date.now() + RESEND_SECONDS * 1000;
      setError('New code sent!', 'ok');
    } catch (err) {
      setError(err.message);
    }
    tickResend();
  } else if (what === 'alt') {
    const input = dialog.querySelector('input[name="username"]');
    input.value = b.dataset.name;
    checkName(input.value);
  }
}

async function onSubmit(e) {
  e.preventDefault();
  const form = e.target;
  const go = form.querySelector('.auth-go');
  if (go.disabled || form.classList.contains('busy')) return;
  const step = form.dataset.step;
  busy(form, true);
  try {
    if (step === 'email') {
      const email = form.email.value.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Please check your email address.');
      state.email = email;
      await sendCode(email);
      state.resendAt = Date.now() + RESEND_SECONDS * 1000;
      play('tap');
      showCode();
    } else if (step === 'code') {
      const needName = await verifyCode(state.email, form.code.value);
      play('reward');
      if (needName) showName();
      else finish();
    } else if (step === 'name') {
      await setUsername(form.username.value.trim());
      play('reward');
      finish();
    }
  } catch (err) {
    busy(form, false);
    setError(err.message);
    if (step === 'code') {
      form.code.value = '';
      paintCode('');
      form.querySelector('.code-boxes')?.classList.add('shake');
      setTimeout(() => form.querySelector('.code-boxes')?.classList.remove('shake'), 450);
      form.code.focus();
    }
    if (err.taken) checkName(form.username.value.trim());
  }
}

function finish() {
  const done = state.onDone;
  dialog.close();
  done(getCurrentUser());
}

function busy(form, on) {
  form.classList.toggle('busy', on);
  const go = form.querySelector('.auth-go');
  if (!go) return;
  if (on) {
    go.dataset.label = go.textContent;
    go.textContent = '...';
    go.disabled = true;
  } else if (go.dataset.label) {
    go.textContent = go.dataset.label;
    go.disabled = false;
  }
}

function setError(text, kind = 'bad') {
  const el = dialog?.querySelector('.auth-error');
  if (!el) return;
  el.textContent = text;
  el.dataset.kind = kind;
}
