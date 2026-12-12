import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'build/icon.png'],
      manifest: {
        name: 'Antrenman Paneli',
        short_name: 'Antrenman',
        description: 'Intervals.icu antrenman ve toparlanma paneli',
        theme_color: '#126f55',
        background_color: '#f6f7f4',
        display: 'standalone',
        orientation: 'portrait-primary',
        scope: '/',
        start_url: '/',
        icons: [
          {
            src: 'build/icon.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/intervals\.icu\/api\/v1\/.*/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'intervals-api',
              expiration: {
                maxEntries: 100,
                maxAgeSeconds: 60 * 60 * 24 * 7, // 1 week
              },
              networkTimeoutSeconds: 10,
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /\/api\/.*/,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'local-api',
              expiration: {
                maxEntries: 50,
                maxAgeSeconds: 60 * 60 * 24, // 1 day
              },
              networkTimeoutSeconds: 5,
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /\.(?:png|jpg|jpeg|svg|gif|webp)$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'images',
              expiration: {
                maxEntries: 100,
                maxAgeSeconds: 60 * 60 * 24 * 30, // 30 days
              },
            },
          },
        ],
      },
      devOptions: {
        enabled: false, // Disable in dev to avoid conflicts
      },
    }),
  ],
  server: {
    port: 3000,
    open: true,
    proxy: {
      '/api': 'http://127.0.0.1:8787'
    }
  },
  build: {
    // esbuild'ın Windows'ta geçici dosya silme hatasını (EPERM) aşmak için
    // transpile adımını atlıyoruz; minify için terser kullanıyoruz.
    target: 'esnext',
    minify: 'terser',
    chunkSizeWarningLimit: 1000,
    // Force include ActivityHeatmap to prevent tree-shaking
    modulePreload: {
      polyfill: false,
    },
  },
  optimizeDeps: {
    include: ['prop-types'],
  },
  // Windows'ta esbuild'ın geçici dosya temizliği OneDrive/antivirus
  // tarafından kilitlenebiliyor. Bu yüzden yukarıdaki build bölümünde
  // target: 'esnext' ve minify: 'terser' kullanılıyor.
  esbuild: {
    // Windows dışında console/debugger ifadelerini kaldır.
    drop: process.platform === 'win32' ? [] : ['console', 'debugger'],
  },
});