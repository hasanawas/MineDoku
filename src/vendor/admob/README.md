# AdMob plugin (vendored)

`admob.esm.js` is `@capacitor-community/admob` 8.5.1 (MIT) with `@capacitor/core` 8 (MIT),
bundled into one ES module with esbuild so the game needs no build step. It is only
loaded inside the Android app, where the native side of the plugin is installed by
`.github/workflows/android.yml`.

```sh
npm i @capacitor-community/admob@8.5.1 @capacitor/core@8 esbuild
echo 'export { AdMob, BannerAdSize, BannerAdPosition, AdmobConsentStatus, RewardAdPluginEvents, InterstitialAdPluginEvents, BannerAdPluginEvents } from "@capacitor-community/admob";' > ad.js
npx esbuild ad.js --bundle --format=esm --minify --target=es2020 --platform=browser --legal-comments=eof --outfile=admob.esm.js
```
