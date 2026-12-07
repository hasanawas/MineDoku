// Player settings, saved in the browser.
const KEY = 'minedoku.settings.v1';
const DEFAULTS = { sound: true, music: true, voice: true };

let settings = { ...DEFAULTS };
try {
  settings = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY)) };
  delete settings.autoCross; // auto-cross was removed
} catch {}

const listeners = new Set();

export const getSetting = (key) => settings[key];

export function setSetting(key, value) {
  settings[key] = value;
  localStorage.setItem(KEY, JSON.stringify(settings));
  listeners.forEach((fn) => fn(key, value));
}

export function onSettingChange(fn) {
  listeners.add(fn);
}
