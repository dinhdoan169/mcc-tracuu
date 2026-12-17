import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Đường dẫn tương đối để chạy được ở mọi nơi (Vercel, Netlify, GitHub Pages, thư mục con)
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false, // tự đăng ký trong src/main.tsx
      filename: 'sw.js',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Tra cứu Cashback',
        short_name: 'Tra cứu Cashback',
        description: 'Tra cứu cửa hàng để biết nên quẹt thẻ nào được hoàn tiền nhiều nhất.',
        lang: 'vi',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#15154a',
        theme_color: '#15154a',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png}'],
        // Có bản mới thì dùng ngay, không đợi đóng hết tab
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        // Trang SEO (cửa hàng, thẻ) là trang tĩnh riêng, không trả về app khi mở link
        navigateFallbackDenylist: [/\/cua-hang\//, /\/the\//, /privacy\.html$/, /sitemap\.xml$/, /robots\.txt$/],
        // data.json: ưu tiên tải bản mới; mạng chậm/mất mạng thì dùng bản đã lưu
        runtimeCaching: [{
          urlPattern: ({ url }) => url.pathname.endsWith('/data.json'),
          handler: 'NetworkFirst',
          options: { cacheName: 'data', networkTimeoutSeconds: 4 },
        }],
      },
    }),
  ],
});
