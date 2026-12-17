// Các tiện ích khi app chạy trong vỏ iOS (Capacitor). Trên web các hàm này không làm gì hoặc dùng bản web.
import { Capacitor } from '@capacitor/core';

export const isNative = () => Capacitor.isNativePlatform();

/** Rung nhẹ khi chạm (chỉ trên app iOS) */
export async function tap() {
  if (!isNative()) return;
  const { Haptics, ImpactStyle } = await import('@capacitor/haptics');
  Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
}

/** Chia sẻ: dùng bảng chia sẻ của iOS trong app, Web Share trên trình duyệt, không có thì sao chép */
export async function shareText(title: string, text: string, url: string): Promise<'shared' | 'copied' | 'none'> {
  try {
    if (isNative()) {
      const { Share } = await import('@capacitor/share');
      await Share.share({ title, text, url, dialogTitle: title });
      return 'shared';
    }
    if (navigator.share) {
      await navigator.share({ title, text, url });
      return 'shared';
    }
    await navigator.clipboard.writeText(`${text} ${url}`);
    return 'copied';
  } catch {
    return 'none';
  }
}

export async function setupNativeChrome() {
  if (!isNative()) return;
  const [{ StatusBar, Style }, { SplashScreen }] = await Promise.all([
    import('@capacitor/status-bar'),
    import('@capacitor/splash-screen'),
  ]);
  StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
  SplashScreen.hide().catch(() => {});
}
