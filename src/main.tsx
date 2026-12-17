import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import App from './App';
import { initAnalytics, track } from './lib/analytics';

import { isNative, setupNativeChrome } from './lib/native';
import { restoreOwnedCards } from './lib/storage';

initAnalytics();
window.addEventListener('appinstalled', () => track('app_installed'));

restoreOwnedCards().finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  setupNativeChrome();
});

// Service worker cho PWA (chạy offline, cài lên màn hình chính). Chỉ đăng ký khi build production.
// App iOS đã có sẵn file trong máy nên không cần service worker
if (import.meta.env.PROD && !isNative() && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
  });
  // Khi bản mới của app được cài xong, tải lại trang một lần để hiện bản mới
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloaded) return;
    reloaded = true;
    window.location.reload();
  });
}
