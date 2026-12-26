import type { NextConfig } from 'next';

/**
 * `ROLLSAVE_ANDROID_EXPORT=1` or `ROLLSAVE_STATIC_EXPORT=1` produces a static
 * site in `out/` that the Android WebView app (`npm run android:sync`) and the
 * Windows desktop app (`npm run desktop:sync`) bundle for offline use.
 */
const isStaticExport =
  process.env.ROLLSAVE_ANDROID_EXPORT === '1' || process.env.ROLLSAVE_STATIC_EXPORT === '1';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  ...(isStaticExport
    ? {
        output: 'export' as const,
        trailingSlash: true,
        images: { unoptimized: true },
      }
    : {
        async headers() {
          return [
            {
              // The service worker must always be revalidated so updates roll out promptly.
              source: '/sw.js',
              headers: [
                { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
                { key: 'Service-Worker-Allowed', value: '/' },
              ],
            },
          ];
        },
      }),
};

export default nextConfig;
