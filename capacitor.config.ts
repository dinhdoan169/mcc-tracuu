import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.congcutienich.cashback',
  appName: 'Tra cứu Cashback',
  webDir: 'dist',
  backgroundColor: '#15154a',
  ios: {
    contentInset: 'never',
    backgroundColor: '#15154a',
    scheme: 'Tra cứu Cashback',
  },
  plugins: {
    SplashScreen: { launchShowDuration: 600, backgroundColor: '#15154a', showSpinner: false },
    StatusBar: { style: 'DARK', overlaysWebView: true },
  },
};

export default config;
