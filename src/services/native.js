// Native Android features through Capacitor plugins (installed by the build in
// .github/workflows/android.yml). The Android app's bridge provides
// window.Capacitor, so no JavaScript package is bundled; on the website these
// return null and the game simply skips the feature.
const NATIVE = typeof window !== 'undefined' && Boolean(window.Capacitor?.isNativePlatform?.());
const cache = {};
export function plugin(name) {
  if (!NATIVE) return null;
  if (!(name in cache)) {
    try {
      const C = window.Capacitor;
      cache[name] = C.isPluginAvailable?.(name) ? C.Plugins?.[name] || C.registerPlugin?.(name) : null;
    } catch {
      cache[name] = null;
    }
  }
  return cache[name];
}
export const isNative = () => NATIVE;
