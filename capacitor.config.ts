import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.tooncraft.studio',
  appName: 'ToonCraft Studio',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
  },
};

export default config;
