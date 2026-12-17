import { useEffect, useState } from 'react';
import { isNative } from './native';

export const KEY = 'thehoantien.owned.v1';

/** Danh sách card_id người dùng đang có, lưu ngay trên máy (không cần đăng nhập) */
export function useOwnedCards() {
  const [owned, setOwned] = useState<string[] | null>(() => {
    try {
      const v = localStorage.getItem(KEY);
      return v ? (JSON.parse(v) as string[]) : null;
    } catch {
      return null;
    }
  });
  useEffect(() => {
    try {
      if (owned) localStorage.setItem(KEY, JSON.stringify(owned));
      // Trên iOS lưu thêm một bản bền hơn (iOS có thể dọn bộ nhớ web khi máy đầy)
      if (owned && isNative()) import('@capacitor/preferences').then(({ Preferences }) => Preferences.set({ key: KEY, value: JSON.stringify(owned) })).catch(() => {});
    } catch {
      /* trình duyệt chặn lưu: vẫn dùng được trong phiên này */
    }
  }, [owned]);
  return [owned, setOwned] as const;
}

/** App iOS: nếu bộ nhớ web bị dọn mất, khôi phục danh sách thẻ từ bản lưu bền trước khi vẽ giao diện */
export async function restoreOwnedCards() {
  if (!isNative()) return;
  try {
    if (localStorage.getItem(KEY)) return;
    const { Preferences } = await import('@capacitor/preferences');
    const { value } = await Preferences.get({ key: KEY });
    if (value) localStorage.setItem(KEY, value);
  } catch { /* bỏ qua */ }
}
