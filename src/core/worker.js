// Builds levels off the main thread so the page never freezes while a hard
// mine is being dug out.
import { buildLevel } from './build-level.js';

self.onmessage = (e) => {
  // `id` names a Daily Dig or boss mine (built from a stand-in level number).
  const { level, key, id } = e.data;
  try {
    self.postMessage({ level, id, data: buildLevel(level, key) });
  } catch (err) {
    self.postMessage({ level, id, error: String(err) });
  }
};
