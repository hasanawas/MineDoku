// Settings > Help & report: the player picks what kind of problem it is,
// writes a few words, can add a photo (a screenshot), and sends it. The
// player's username, level and phone are added so the report can be followed up.
import { reportsOpen, sendReport, shrinkPhoto } from '../services/report.js';

let ctx = null;
// { openModal, play, toast, details() }
export function setupHelp(c) {
  ctx = c;
}

const TYPES = [
  { id: 'Bug', label: 'Bug' },
  { id: 'Level stuck', label: 'Level stuck' },
  { id: 'Ads', label: 'Ads' },
  { id: 'Idea', label: 'Idea' },
  { id: 'Other', label: 'Other' },
];
const MAX_WORDS = 1000;
let draft = { type: 'Bug', message: '', photo: null, url: '' };

export function openHelp() {
  const open = reportsOpen();
  ctx.openModal(`<form class="help" data-help-form novalidate>
    <h2>Help &amp; report</h2>
    <p class="muted help-intro">Something wrong, or an idea? Tell us and we'll look at it.</p>
    <div class="help-types" role="radiogroup" aria-label="What is it about?">
      ${TYPES.map((t) => `<button type="button" class="help-chip ${draft.type === t.id ? 'on' : ''}" role="radio" aria-checked="${draft.type === t.id}" data-help-type="${t.id}">${t.label}</button>`).join('')}
    </div>
    <label class="help-box"><span class="muted">What happened?</span>
      <textarea name="message" maxlength="${MAX_WORDS}" rows="4" placeholder="For example: on level 52 the Play button shows only the diamond">${escapeText(draft.message)}</textarea></label>
    <div class="help-photo">
      ${draft.photo
        ? `<span class="help-thumb"><img src="${draft.url}" alt="Your photo" /><button type="button" class="help-x" data-help-clear aria-label="Remove photo">×</button></span>`
        : `<label class="help-add"><input type="file" accept="image/*" data-help-file hidden /><span class="help-add-ic" aria-hidden="true">+</span>Add a photo</label>`}
      <span class="muted small">A screenshot helps a lot.</span>
    </div>
    <p class="help-err" data-help-err hidden></p>
    ${open ? '' : '<p class="muted small help-closed">Reports open soon.</p>'}
    <div class="win-actions">
      <button type="button" class="ghost" data-action="close-modal">Cancel</button>
      <button type="submit" class="primary" ${open ? '' : 'disabled'}>Send</button>
    </div>
  </form>`);
}

function escapeText(s) {
  return String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
}

function keepMessage() {
  const box = document.querySelector('[data-help-form] textarea');
  if (box) draft.message = box.value;
}

// Wired once from app.js: clicks, the file picker and the send button.
export function helpEvents(root) {
  root.addEventListener('click', (e) => {
    const chip = e.target.closest?.('[data-help-type]');
    if (chip) {
      keepMessage();
      draft.type = chip.dataset.helpType;
      openHelp();
      return;
    }
    if (e.target.closest?.('[data-help-clear]')) {
      keepMessage();
      if (draft.url) URL.revokeObjectURL(draft.url);
      draft.photo = null;
      draft.url = '';
      openHelp();
    }
  });
  root.addEventListener('change', async (e) => {
    const input = e.target.closest?.('[data-help-file]');
    if (!input?.files?.[0]) return;
    keepMessage();
    draft.photo = await shrinkPhoto(input.files[0]);
    draft.url = URL.createObjectURL(draft.photo);
    openHelp();
  });
  root.addEventListener('submit', async (e) => {
    const form = e.target.closest?.('[data-help-form]');
    if (!form) return;
    e.preventDefault();
    keepMessage();
    const err = form.querySelector('[data-help-err]');
    const message = draft.message.trim();
    if (message.length < 3) {
      err.textContent = 'Please write a few words about it.';
      err.hidden = false;
      return;
    }
    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true;
    btn.textContent = 'Sending...';
    try {
      await sendReport({ type: draft.type, message, photo: draft.photo, details: ctx.details() });
      if (draft.url) URL.revokeObjectURL(draft.url);
      draft = { type: 'Bug', message: '', photo: null, url: '' };
      ctx.play('reward');
      ctx.openModal(`<div class="help help-done">
        <div class="help-done-ic" aria-hidden="true">✓</div>
        <h2>Thanks, miner!</h2>
        <p class="muted">Your report is on its way. We read every one.</p>
        <div class="win-actions"><button class="primary" data-action="close-modal">Done</button></div>
      </div>`);
    } catch (x) {
      err.textContent = x.message;
      err.hidden = false;
      btn.disabled = false;
      btn.textContent = 'Send';
    }
  });
}
