import type { ExpoConfig } from 'expo/config';

// versionCode must grow with every build, CI passes the run number
const build = Number(process.env.BUILD_NUMBER ?? '1') || 1;
const baseUrl = process.env.EXPO_BASE_URL ?? '';

const config: ExpoConfig = {
  name: 'Gym',
  slug: 'gym-app',
  version: '1.2.0',
  orientation: 'portrait',
  scheme: 'gymapp',
  userInterfaceStyle: 'automatic',
  icon: './assets/icon.png',
  backgroundColor: '#0B0E13',
  android: {
    package: 'de.giannirandone.gym',
    versionCode: build,
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#11151C',
    },
    softwareKeyboardLayoutMode: 'resize',
    predictiveBackGestureEnabled: false,
    permissions: ['VIBRATE', 'POST_NOTIFICATIONS'],
  },
  web: {
    output: 'single',
    favicon: './assets/favicon.png',
    name: 'Gym',
    shortName: 'Gym',
    themeColor: '#0B0E13',
    backgroundColor: '#0B0E13',
  },
  plugins: [
    'expo-router',
    'expo-sqlite',
    ['expo-notifications', { color: '#FF6A3D' }],
    [
      'expo-splash-screen',
      {
        backgroundColor: '#0B0E13',
        image: './assets/splash-icon.png',
        imageWidth: 140,
      },
    ],
  ],
  experiments: {
    typedRoutes: false,
    ...(baseUrl ? { baseUrl } : {}),
  },
  extra: {
    build,
  },
};

export default config;
