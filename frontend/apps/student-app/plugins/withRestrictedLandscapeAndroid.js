const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

const RESTRICTED_RESIZABILITY_PROPERTY =
  'android.window.PROPERTY_COMPAT_ALLOW_RESTRICTED_RESIZABILITY';

const withRestrictedLandscapeAndroid = config =>
  withAndroidManifest(config, modConfig => {
    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(
      modConfig.modResults,
    );
    application.property ??= [];

    const existingProperty = application.property.find(
      property => property.$?.['android:name'] === RESTRICTED_RESIZABILITY_PROPERTY,
    );

    if (existingProperty) {
      existingProperty.$['android:value'] = 'true';
    } else {
      application.property.push({
        $: {
          'android:name': RESTRICTED_RESIZABILITY_PROPERTY,
          'android:value': 'true',
        },
      });
    }

    return modConfig;
  });

module.exports = withRestrictedLandscapeAndroid;
