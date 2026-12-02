import { createSerwistRoute } from '@serwist/turbopack';
import { BASE_PATH } from '@/lib/pwa';

// `dynamic`, `dynamicParams` and `revalidate` are not re-exported: route segment config
// is not allowed together with `cacheComponents`. `generateStaticParams` still prerenders sw.js.
const route = createSerwistRoute({
  additionalPrecacheEntries: [{ url: `${BASE_PATH}/~offline`, revision: process.env.VERCEL_GIT_COMMIT_SHA ?? 'v1' }],
  swSrc: 'app/sw.ts',
  useNativeEsbuild: true,
});
export const { generateStaticParams, GET } = route;
