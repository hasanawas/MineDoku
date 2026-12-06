// Builds levels off the main thread so the page never freezes while a hard
// mine is being dug out.
import { buildLevel } from './build-level.js';

self.onmessage = (e) => {
  const { level, key } = e.data;
  try {
    self.postMessage({ level, data: buildLevel(level, key) });
  } catch (err) {
    self.postMessage({ level, error: String(err) });
  }
};
