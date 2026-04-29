module.exports = {
  dependencies: {
    'react-native-worklets-core': {
      platforms: {
        android: {
          packageImportPath: '// react-native-worklets-core uses a fully qualified package instance.',
          packageInstance: 'new com.worklets.WorkletsPackage()',
        },
      },
    },
  },
};
