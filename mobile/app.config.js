const path = require('path');
require('dotenv').config({
  path: path.resolve(
    __dirname,
    process.env.APP_ENV === 'production' ? '.env.production' : '.env.local'
  ),
});

module.exports = {
  expo: {
    name: 'FocusFlow',
    slug: 'focusflow',
    scheme: 'focusflow',
    version: '1.0.0',
    orientation: 'portrait',
    icon: './assets/icon.png',
    userInterfaceStyle: 'dark',
    ios: {
      bundleIdentifier: 'com.focusflow.app',
      infoPlist: {
        UIBackgroundModes: ['audio'],
      },
    },
    android: {
      adaptiveIcon: {
        backgroundColor: '#161624',
        foregroundImage: './assets/android-icon-foreground.png',
        backgroundImage: './assets/android-icon-background.png',
        monochromeImage: './assets/android-icon-monochrome.png',
      },
      predictiveBackGestureEnabled: false,
      package: 'com.focusflow.app',
      usesCleartextTraffic: true,
    },
    web: {
      favicon: './assets/favicon.png',
    },
    plugins: [
      'expo-router',
      'expo-secure-store',
      'expo-audio',
      '@react-native-google-signin/google-signin',
      [
        'expo-notifications',
        {
          icon: './assets/icon.png',
          color: '#ee6055',
        },
      ],
    ],
    extra: {
      apiUrl: process.env.EXPO_PUBLIC_API_URL,
    },
  },
};
