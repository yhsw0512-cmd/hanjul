import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      // 새 버전은 앱을 완전히 닫았다 열 때 적용된다. 쓰는 중에 새로고침하지 않는다.
      registerType: 'prompt',
      includeAssets: ['apple-touch-icon.png'],
      // 같은 주소 아래 dokhae/(독해 앱 "한 편")는 그 앱의 서비스 워커가 맡는다.
      workbox: { navigateFallbackDenylist: [/\/dokhae\//] },
      manifest: {
        name: '한 줄 회고',
        short_name: '한 줄',
        description: '하루에 한 문장을 쓰는 일기',
        lang: 'ko',
        display: 'standalone',
        orientation: 'portrait',
        start_url: './',
        scope: './',
        background_color: '#f7f3ea',
        theme_color: '#f7f3ea',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
