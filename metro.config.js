// Learn more https://docs.expo.dev/guides/customizing-metro/
const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// cssInterop for NativeWind
config.transformer.unstable_allowRequireContext = true;

// Compiles global.css into native styles. Without this, className has no
// effect on Android/iOS (web still works through PostCSS).
module.exports = withNativeWind(config, { input: "./global.css" });
