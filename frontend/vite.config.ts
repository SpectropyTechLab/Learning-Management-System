// vite.config.ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import path from 'path'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['logo.png', 'gvjb.png'],
      manifest: {
        name: 'Spectropy LMS',
        short_name: 'Spectropy',
        description: 'Spectropy Learning Management System',
        theme_color: '#0b1f44',
        background_color: '#ffffff',
        display: 'standalone',
        scope: '/',
        start_url: '/',
        icons: [
          {
            src: '/logo.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: '/logo.png',
            sizes: '512x512',
            type: 'image/png',
          },
        ],
      },
      workbox: {
        // Install only the application shell. Route-level chunks, Studio labs,
        // simulations and media are cached after the user actually opens them.
        // This preserves useful offline revisits without downloading every role
        // and feature during service-worker installation.
        globPatterns: [
          'index.html',
          'assets/app-*.js',
          'assets/index-*.css',
        ],
        cleanupOutdatedCaches: true,
        // Lab and simulation HTML files are standalone runtimes, not SPA routes.
        // Without these exclusions, the navigation fallback can render the LMS
        // application shell inside their iframes in production.
        navigateFallbackDenylist: [
          /^\/studio-labs\//,
          /^\/simulation-runtimes\//,
          // Landing-page proof material is intentionally served as standalone
          // SCORM/flipbook content. Letting the SPA navigation fallback handle
          // these URLs opens the LMS shell instead of the requested resource.
          /^\/landing-proof\//,
          /^\/ai-classroom\/demos\//,
          /^\/IIT_Foundation_Analysis_MH2662\.pdf$/,
        ],
        runtimeCaching: [
          {
            // Hashed feature chunks are immutable and safe to reuse offline once
            // visited. API responses are intentionally outside this rule.
            urlPattern: ({ request, url }) =>
              url.origin === self.location.origin &&
              !url.pathname.startsWith('/api/') &&
              request.destination === 'script',
            handler: 'CacheFirst',
            options: {
              cacheName: 'spectropy-feature-scripts',
              cacheableResponse: { statuses: [0, 200] },
              expiration: {
                maxEntries: 250,
                maxAgeSeconds: 30 * 24 * 60 * 60,
              },
            },
          },
          {
            urlPattern: ({ request, url }) =>
              url.origin === self.location.origin &&
              !url.pathname.startsWith('/api/') &&
              request.destination === 'style',
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'spectropy-feature-styles',
              cacheableResponse: { statuses: [0, 200] },
              expiration: {
                maxEntries: 80,
                maxAgeSeconds: 30 * 24 * 60 * 60,
              },
            },
          },
          {
            // Standalone teaching labs and simulations must keep their own HTML
            // entry points rather than receiving the SPA navigation fallback.
            urlPattern: ({ url }) =>
              url.origin === self.location.origin &&
              (/^\/studio-labs\//.test(url.pathname) ||
                /^\/simulation-runtimes\//.test(url.pathname)),
            handler: 'CacheFirst',
            options: {
              cacheName: 'spectropy-teaching-runtimes',
              cacheableResponse: { statuses: [0, 200] },
              expiration: {
                maxEntries: 300,
                maxAgeSeconds: 30 * 24 * 60 * 60,
              },
            },
          },
          {
            // Cache public visual teaching assets on demand, never authenticated
            // or tenant-specific API responses.
            urlPattern: ({ request, url }) =>
              url.origin === self.location.origin &&
              !url.pathname.startsWith('/api/') &&
              ['image', 'audio', 'video', 'font'].includes(request.destination),
            handler: 'CacheFirst',
            options: {
              cacheName: 'spectropy-public-media',
              cacheableResponse: { statuses: [0, 200] },
              expiration: {
                maxEntries: 200,
                maxAgeSeconds: 14 * 24 * 60 * 60,
              },
              rangeRequests: true,
            },
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        // Give the single startup entry a distinct name so Workbox can
        // precache it without also matching optional `index-*` feature chunks.
        entryFileNames: 'assets/app-[hash].js',
      },
    },
  },
  server: {
    port: 5100,
    host: true,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        secure: false,
      },
    },
  },
})
