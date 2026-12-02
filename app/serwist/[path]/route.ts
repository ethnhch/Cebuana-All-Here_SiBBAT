import { createSerwistRoute } from '@serwist/turbopack';
import { BASE_PATH } from '@/lib/pwa';

// `generateStaticParams` prerenders sw.js at build time.
const route = createSerwistRoute({
  additionalPrecacheEntries: [{ url: `${BASE_PATH}/~offline`, revision: process.env.VERCEL_GIT_COMMIT_SHA ?? 'v1' }],
  swSrc: 'app/sw.ts',
  useNativeEsbuild: true,
  // A service worker has no `process`. Bake the base path in at build time, or sw.js fails to load.
  esbuildOptions: { define: { 'process.env.NEXT_PUBLIC_BASE_PATH': JSON.stringify(BASE_PATH) } },
});
export const { generateStaticParams, GET } = route;
