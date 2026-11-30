// Expo's default config already understands npm workspaces (packages/*)
const { getDefaultConfig } = require('expo/metro-config');

module.exports = getDefaultConfig(__dirname);
