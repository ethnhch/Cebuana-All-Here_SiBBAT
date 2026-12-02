/// <reference lib="esnext" />
/// <reference lib="webworker" />
import { CacheFirst, ExpirationPlugin, Serwist, StaleWhileRevalidate, type PrecacheEntry, type SerwistGlobalConfig } from 'serwist';
import { BASE_PATH } from '../lib/pwa';

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}
declare const self: ServiceWorkerGlobalScope;

// Only same-origin static files are cached at runtime. API routes, pages and Supabase calls
// always go to the network, so Counter Check never answers from stale data.
const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    {
      matcher: ({ request, sameOrigin }) => sameOrigin && (request.destination === 'style' || request.destination === 'script'),
      handler: new StaleWhileRevalidate({ cacheName: 'static-assets' }),
    },
    {
      matcher: ({ request, sameOrigin }) => sameOrigin && (request.destination === 'image' || request.destination === 'font'),
      handler: new CacheFirst({
        cacheName: 'static-media',
        plugins: [new ExpirationPlugin({ maxEntries: 64, maxAgeSeconds: 60 * 60 * 24 * 30 })],
      }),
    },
  ],
  fallbacks: {
    entries: [{ url: `${BASE_PATH}/~offline`, matcher: ({ request }) => request.destination === 'document' }],
  },
});

serwist.addEventListeners();
