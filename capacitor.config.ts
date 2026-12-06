import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "io.dropvault.app",
  appName: "DropVault",
  webDir: "dist",
  bundledWebRuntime: false,
  android: {
    backgroundColor: "#080d18",
    allowMixedContent: false
  }
};

export default config;
