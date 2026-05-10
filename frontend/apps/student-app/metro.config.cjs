const { getDefaultConfig } = require('expo/metro-config');
const exclusionList = require('metro-config/private/defaults/exclusionList').default;
const path = require('path');

const projectRoot = __dirname;
const config = getDefaultConfig(projectRoot);

config.maxWorkers = 1;

function escapeForRegex(filePath) {
  return filePath.replace(/[|\\{}()[\]^$+*?.]/g, '\\$&');
}

const nativeBuildOutputPaths = [
  path.join(projectRoot, '.gradle-user-home'),
  path.join(projectRoot, 'android', '.gradle'),
  path.join(projectRoot, 'android', '.kotlin'),
  path.join(projectRoot, 'android', '.cxx'),
  path.join(projectRoot, 'android', 'build'),
  path.join(projectRoot, 'android', 'app', '.cxx'),
  path.join(projectRoot, 'android', 'app', 'build'),
  path.join(projectRoot, 'node_modules', '@react-native', 'gradle-plugin', '.gradle'),
  path.join(projectRoot, 'node_modules', '@react-native', 'gradle-plugin', 'build'),
  path.join(projectRoot, 'node_modules', 'react-native-worklets-core', 'android', '.cxx'),
  path.join(projectRoot, 'node_modules', 'react-native-worklets-core', 'android', 'build'),
  path.join(projectRoot, 'node_modules', 'react-native-vision-camera', 'android', '.cxx'),
  path.join(projectRoot, 'node_modules', 'react-native-vision-camera', 'android', 'build'),
];

const nativeBuildOutputPatterns = [
  /[/\\]android[/\\](?:\.gradle|\.kotlin|\.cxx|build)(?:[/\\].*)?$/,
  /[/\\]android[/\\]app[/\\](?:\.cxx|build)(?:[/\\].*)?$/,
  /[/\\]node_modules[/\\].+[/\\]android[/\\](?:\.cxx|build)(?:[/\\].*)?$/,
  /[/\\]node_modules[/\\].+[/\\]\.gradle(?:[/\\].*)?$/,
  /[/\\]node_modules[/\\]@react-native[/\\]gradle-plugin[/\\].+[/\\]build(?:[/\\].*)?$/,
  /[/\\]node_modules[/\\]expo-dev-launcher[/\\]expo-dev-launcher-gradle-plugin[/\\].+[/\\]build(?:[/\\].*)?$/,
  /[/\\]node_modules[/\\]expo-modules-autolinking[/\\]android[/\\]expo-gradle-plugin[/\\].+[/\\]build(?:[/\\].*)?$/,
  /[/\\]node_modules[/\\]expo-modules-core[/\\]expo-module-gradle-plugin[/\\].+[/\\]build(?:[/\\].*)?$/,
];

config.resolver.blockList = exclusionList(
  [
    ...nativeBuildOutputPaths.map((nativeBuildOutputPath) => {
      return new RegExp(`${escapeForRegex(nativeBuildOutputPath)}[/\\\\].*`);
    }),
    ...nativeBuildOutputPatterns,
  ],
);

config.transformer.unstable_workerThreads = true;

module.exports = config;
