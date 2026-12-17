// Google Analytics 4. Chỉ chạy trên tên miền thật (không chạy khi phát triển hay xem thử),
// không gửi nội dung người dùng gõ vào ô tìm kiếm.
import { GA_ID } from '../config';
import { isStandalone } from './pwa';

type Gtag = (...args: unknown[]) => void;
declare global { interface Window { dataLayer?: unknown[]; gtag?: Gtag } }

const enabled = !!GA_ID && import.meta.env.PROD && /(^|\.)congcutienich\.com$/.test(location.hostname);

export function initAnalytics() {
  if (!enabled || window.gtag) return;
  window.dataLayer = window.dataLayer || [];
  // gtag cần đúng đối tượng arguments
  window.gtag = function gtag() { window.dataLayer!.push(arguments); } as Gtag;
  window.gtag('js', new Date());
  window.gtag('set', 'user_properties', { app_mode: isStandalone() ? 'installed' : 'browser' });
  // cookie_domain 'auto' đặt cookie ở congcutienich.com để đo chung mọi subdomain
  window.gtag('config', GA_ID, { cookie_domain: 'auto', app_mode: isStandalone() ? 'installed' : 'browser' });
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.appendChild(s);
}

export function track(event: string, params: Record<string, string | number | boolean | undefined> = {}) {
  if (!enabled || !window.gtag) return;
  window.gtag('event', event, params);
}
