import { createSerwistRoute } from '@serwist/turbopack';
import { BASE_PATH } from '@/lib/pwa';

// `generateStaticParams` prerenders sw.js at build time.
const route = createSerwistRoute({
  additionalPrecacheEntries: [{ url: `${BASE_PATH}/~offline`, revision: process.env.VERCEL_GIT_COMMIT_SHA ?? 'v1' }],
  swSrc: 'app/sw.ts',
  useNativeEsbuild: true,
});
export const { generateStaticParams, GET } = route;
