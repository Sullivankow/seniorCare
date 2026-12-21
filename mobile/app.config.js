/** The EAS project ID is supplied by the build environment, never committed here. */
module.exports = function appConfig({ config }) {
  return {
    ...config,
    extra: {
      ...config.extra,
      eas: {
        ...config.extra?.eas,
        projectId: process.env.EXPO_PUBLIC_EAS_PROJECT_ID ?? config.extra?.eas?.projectId,
      },
    },
  };
};
