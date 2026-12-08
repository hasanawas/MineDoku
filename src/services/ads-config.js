// AdMob IDs for the Android app (MineDoku in Hasan's AdMob account).
// The App ID (the one with "~") is also copied into the Android build by
// .github/workflows/android.yml, so this file is the only place to change it.
//
// TESTING = true shows Google's sample ads instead of real ones (no earnings).
// To see test ads on your own phone with TESTING = false, add the phone under
// AdMob > Settings > Test devices, and never tap your own real ads.
export const ADMOB_APP_ID = 'ca-app-pub-9997525193689947~3139171670';
export const ADMOB_UNITS = {
  rewarded: 'ca-app-pub-9997525193689947/2113477574',
  interstitial: 'ca-app-pub-9997525193689947/9424991385',
  banner: 'ca-app-pub-9997525193689947/7174232563',
};
export const TESTING = false;
