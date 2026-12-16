const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const appEntry = path.join(__dirname, 'App.js');

config.resolver.resolveRequest = (context, moduleName, platform) => {
  const isReactModule = moduleName === 'react' || moduleName.startsWith('react/');
  const isReactNativeModule =
    moduleName === 'react-native' || moduleName.startsWith('react-native/');

  if (isReactModule || isReactNativeModule) {
    return context.resolveRequest(
      { ...context, originModulePath: appEntry },
      moduleName,
      platform,
    );
  }

  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
