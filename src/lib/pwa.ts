import { isNative } from './native';
// Nhận biết app đang mở từ màn hình chính (PWA) hay từ trình duyệt, và nền tảng để hướng dẫn cài

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };

let deferred: InstallPrompt | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((f) => f());

// Chrome/Edge trên Android và máy tính: giữ lại sự kiện để hiện nút "Cài app" của riêng mình
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferred = e as InstallPrompt;
  notify();
});
window.addEventListener('appinstalled', () => {
  deferred = null;
  installed = true;
  notify();
});
let installed = false;

export const onPwaChange = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
export const canPrompt = () => !!deferred;
export const wasInstalled = () => installed;

export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false;
  const p = deferred;
  deferred = null;
  await p.prompt();
  const { outcome } = await p.userChoice;
  notify();
  return outcome === 'accepted';
}

export function isStandalone(): boolean {
  return isNative() ||
    window.matchMedia?.('(display-mode: standalone)').matches
    || window.matchMedia?.('(display-mode: fullscreen)').matches
    || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export type Platform = 'ios' | 'android' | 'inapp' | 'desktop';

export function platform(): Platform {
  const ua = navigator.userAgent;
  // Trình duyệt bên trong Zalo, Facebook, Messenger, Instagram… không cài được app
  if (/Zalo|FBAN|FBAV|FB_IAB|Instagram|Line\/|TikTok|musical_ly/i.test(ua)) return 'inapp';
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (ios) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'desktop';
}
