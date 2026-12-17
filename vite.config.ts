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
        name: 'Thẻ Hoàn Tiền',
        short_name: 'Hoàn Tiền',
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
        // data.json: dùng bản đã lưu ngay, đồng thời tải bản mới ở nền
        runtimeCaching: [{
          urlPattern: ({ url }) => url.pathname.endsWith('/data.json'),
          handler: 'StaleWhileRevalidate',
          options: { cacheName: 'data' },
        }],
      },
    }),
  ],
});
