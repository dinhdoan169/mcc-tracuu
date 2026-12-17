import { useEffect, useState } from 'react';

const KEY = 'thehoantien.owned.v1';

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
    } catch {
      /* trình duyệt chặn lưu: vẫn dùng được trong phiên này */
    }
  }, [owned]);
  return [owned, setOwned] as const;
}
