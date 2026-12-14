/**
 * Dynamic Expo config layered on top of app.json.
 * Keeps app.json unchanged for mobile builds, Vercel, and root-hosted CI tests,
 * while allowing subpath hosting (e.g. GitHub Pages at /nestmind) via EXPO_BASE_URL.
 */
module.exports = ({ config }) => {
  const rawBaseUrl = process.env.EXPO_BASE_URL?.trim();
  if (!rawBaseUrl) {
    return config;
  }

  const trimmed = rawBaseUrl.replace(/^\/+|\/+$/g, '');
  if (!trimmed) {
    return config;
  }

  return {
    ...config,
    experiments: {
      ...config.experiments,
      baseUrl: `/${trimmed}`,
    },
  };
};
