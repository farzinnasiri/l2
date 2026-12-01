const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');
const config = getDefaultConfig(__dirname);
// The Expo client reads the existing typed Convex API and pure L2 policies.
config.watchFolders = [...new Set([...config.watchFolders, path.resolve(__dirname, '..')])];
// Shared source uses Expo's renderer. Metro-generated modules for shared
// assets also need Expo's native asset registry.
config.resolver.resolveRequest = (context, name, platform) => context.resolveRequest(
  /^(react|react-dom)(?:\/|$)/.test(name) || name === 'react-native/asset-registry'
    ? { ...context, originModulePath: __filename } : context,
  name,
  platform,
);
module.exports = config;
