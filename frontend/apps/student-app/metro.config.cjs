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
  path.join(projectRoot, 'android', '.cxx'),
  path.join(projectRoot, 'android', 'app', 'build'),
  path.join(projectRoot, 'node_modules', 'react-native-worklets-core', 'android', '.cxx'),
  path.join(projectRoot, 'node_modules', 'react-native-worklets-core', 'android', 'build'),
  path.join(projectRoot, 'node_modules', 'react-native-vision-camera', 'android', '.cxx'),
  path.join(projectRoot, 'node_modules', 'react-native-vision-camera', 'android', 'build'),
];

config.resolver.blockList = exclusionList(
  nativeBuildOutputPaths.map((nativeBuildOutputPath) => {
    return new RegExp(`${escapeForRegex(nativeBuildOutputPath)}[/\\\\].*`);
  }),
);

config.transformer.unstable_workerThreads = true;

module.exports = config;
