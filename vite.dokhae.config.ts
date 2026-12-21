// 독해 앱 "한 편"을 dist/dokhae/에 만든다. 일기 앱(vite.config.ts) 다음에 빌드한다.
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  root: 'dokhae',
  base: './',
  build: { outDir: '../dist/dokhae', emptyOutDir: true },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['apple-touch-icon.png'],
      workbox: {
        // 글은 날마다 늘어나므로 미리 받지 않고, 읽은 글만 저장해 오프라인에서도 다시 연다.
        // SDK는 키를 넣고 온라인에서 글을 만들 때만 쓰므로 미리 받지 않는다.
        globIgnores: ['passages/**', 'assets/sdk-*.js'],
        runtimeCaching: [
          {
            urlPattern: /\/passages\/index\.json$/,
            handler: 'NetworkFirst',
            options: { cacheName: 'dokhae-index', networkTimeoutSeconds: 4 },
          },
          {
            urlPattern: /\/passages\/.+\.json$/,
            handler: 'CacheFirst',
            options: { cacheName: 'dokhae-passages', expiration: { maxEntries: 400 } },
          },
        ],
      },
      manifest: {
        name: '한 편 — 매일 독해',
        short_name: '한 편',
        description: '매일 교양 글 한두 편을 읽고 문제를 푸는 문해력 훈련',
        lang: 'ko',
        display: 'standalone',
        start_url: './',
        scope: './',
        background_color: '#f6f4ee',
        theme_color: '#f6f4ee',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
