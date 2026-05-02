const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);
const defaultResolveRequest = config.resolver.resolveRequest;

config.transformer.babelTransformerPath = require.resolve('react-native-svg-transformer');
config.resolver.assetExts = config.resolver.assetExts.filter((ext) => ext !== 'svg');
config.resolver.assetExts = Array.from(new Set([...config.resolver.assetExts, 'wasm']));
config.resolver.sourceExts = Array.from(new Set([...config.resolver.sourceExts, 'svg', 'mjs']));
config.resolver.extraNodeModules = {
  ...(config.resolver.extraNodeModules || {}),
  ws: path.resolve(__dirname, 'src/shims/ws.js'),
  stream: path.resolve(__dirname, 'src/shims/stream.js'),
};
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'ws') {
    return {
      type: 'sourceFile',
      filePath: path.resolve(__dirname, 'src/shims/ws.js'),
    };
  }
  if (moduleName === 'stream') {
    return {
      type: 'sourceFile',
      filePath: path.resolve(__dirname, 'src/shims/stream.js'),
    };
  }
  if (defaultResolveRequest) {
    return defaultResolveRequest(context, moduleName, platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
