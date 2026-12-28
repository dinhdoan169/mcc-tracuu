// Google Analytics 4. Chỉ chạy trên tên miền thật (không chạy khi phát triển hay xem thử),
// không gửi nội dung người dùng gõ vào ô tìm kiếm.
import { GA_ID } from '../config';
import { isStandalone } from './pwa';
import { isNative } from './native';
import { isEmbed } from './mode';

type Gtag = (...args: unknown[]) => void;
declare global { interface Window { dataLayer?: unknown[]; gtag?: Gtag } }

const enabled = !!GA_ID && import.meta.env.PROD && (isNative() || /(^|\.)congcutienich\.com$/.test(location.hostname));
const mode = () => (isNative() ? 'ios_app' : isEmbed ? 'desktop_demo' : isStandalone() ? 'installed' : 'browser');

// Trong app iOS không dùng được cookie của trình duyệt, nên tự giữ mã người dùng ẩn danh
function nativeClientId() {
  const K = 'ga.client_id';
  let id = localStorage.getItem(K);
  if (!id) {
    id = `${Math.floor(Math.random() * 1e10)}.${Math.floor(Date.now() / 1000)}`;
    localStorage.setItem(K, id);
  }
  return id;
}

export function initAnalytics() {
  if (!enabled || window.gtag) return;
  window.dataLayer = window.dataLayer || [];
  // gtag cần đúng đối tượng arguments
  window.gtag = function gtag() { window.dataLayer!.push(arguments); } as Gtag;
  window.gtag('js', new Date());
  window.gtag('set', 'user_properties', { app_mode: mode() });
  if (isNative()) {
    window.gtag('config', GA_ID, {
      client_storage: 'none', client_id: nativeClientId(),
      page_location: 'https://cashback.congcutienich.com/ios-app', page_title: 'Tra cứu Cashback (iOS)',
    });
  } else {
    // cookie_domain 'auto' đặt cookie ở congcutienich.com để đo chung mọi subdomain
    // Khung dùng thử trên máy tính không tính thêm lượt xem trang (trang ngoài đã tính)
    window.gtag('config', GA_ID, { cookie_domain: 'auto', send_page_view: !isEmbed });
  }
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.appendChild(s);
}

export function track(event: string, params: Record<string, string | number | boolean | undefined> = {}) {
  if (!enabled || !window.gtag) return;
  window.gtag('event', event, params);
}
