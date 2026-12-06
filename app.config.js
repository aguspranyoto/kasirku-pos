// Expo config with Firebase (free-tier / Spark only) via EXPO_PUBLIC_* env vars.
const base = {
  name: 'KasirKu POS',
  slug: 'kasirku-pos',
  version: '1.0.0',
  orientation: 'landscape',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  splash: {
    image: './assets/splash-icon.png',
    resizeMode: 'contain',
    backgroundColor: '#F7FAF8',
  },
  ios: { supportsTablet: true, bundleIdentifier: 'com.kopinusantara.kasirku' },
  android: {
    package: 'com.kopinusantara.kasirku',
    versionCode: 1,
    adaptiveIcon: {
      backgroundColor: '#E6F4FE',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  web: { favicon: './assets/favicon.png' },
  plugins: ['expo-sqlite', 'expo-secure-store', 'expo-updates'],
  updates: { enabled: true, checkAutomatically: 'ON_LOAD' },
  extra: {
    firebase: {
      apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? '',
      authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? '',
      projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? '',
      appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID ?? '',
    },
    outletId: process.env.EXPO_PUBLIC_OUTLET_ID ?? 'kemang',
    midtransWorkerUrl: process.env.EXPO_PUBLIC_MIDTRANS_WORKER_URL ?? '',
  },
};

export default base;
