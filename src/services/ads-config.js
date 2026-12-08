// AdMob IDs for the Android app. These are Google's official TEST IDs: they show
// sample ads and earn nothing. Replace them with your own from admob.google.com
// (Apps > MineDoku > App settings, and Ad units), then set TESTING to false.
//
// The App ID (the one with "~") is also copied into the Android build by
// .github/workflows/android.yml, so this file is the only place to change it.
export const ADMOB_APP_ID = 'ca-app-pub-3940256099942544~3347511713';
export const ADMOB_UNITS = {
  rewarded: 'ca-app-pub-3940256099942544/5224354917',
  interstitial: 'ca-app-pub-3940256099942544/1033173712',
  banner: 'ca-app-pub-3940256099942544/6300978111',
};
export const TESTING = true;
