import { isNative } from './native';
import { SITE_URL } from '../config';
import type { RawData } from './types';
import { buildDb, type Db } from './db';

export { buildDb, type Db };

async function fetchOnce(url: string, init?: RequestInit): Promise<RawData> {
  const res = await fetch(url, init);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as RawData;
}

/** Tải dữ liệu, lỗi mạng thì thử lại tối đa 3 lần (mạng chập chờn, hoặc trình duyệt đang đổi sang bản app mới) */
async function fetchRaw(url: string, init?: RequestInit): Promise<RawData> {
  let err: unknown;
  for (let i = 0; i < 3; i++) {
    try {
      // Lần thử lại bỏ qua bộ nhớ đệm của trình duyệt
      return await fetchOnce(i ? `${url}${url.includes('?') ? '&' : '?'}r=${Date.now()}` : url, i ? { ...init, cache: 'no-store' } : init);
    } catch (e) {
      err = e;
      await new Promise((r) => setTimeout(r, 800 * (i + 1)));
    }
  }
  throw err;
}

/**
 * Web: đọc data.json cùng chỗ với app (service worker lo bản offline).
 * App iOS: mở ngay bằng bản đã lưu trên máy (hoặc bản đi kèm app), rồi tải bản mới nhất từ web;
 * có bản mới thì lưu lại và gọi onUpdate để màn hình cập nhật. Không cần cập nhật app để có dữ liệu mới.
 */
export async function loadDb(onUpdate?: (db: Db) => void): Promise<Db> {
  if (!isNative()) return buildDb(await fetchRaw(`${import.meta.env.BASE_URL}data.json`));

  const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
  const FILE = 'data.json';
  let raw: RawData | null = null;
  try {
    const f = await Filesystem.readFile({ path: FILE, directory: Directory.Data, encoding: Encoding.UTF8 });
    raw = JSON.parse(f.data as string) as RawData;
  } catch { /* chưa có bản lưu */ }
  const bundled = await fetchRaw(`${import.meta.env.BASE_URL}data.json`).catch(() => null);
  // Dùng bản mới hơn giữa bản đã lưu và bản đi kèm app (khi app vừa được cập nhật)
  if (!raw || (bundled && bundled.generatedAt > raw.generatedAt)) raw = bundled;
  if (!raw) raw = await fetchRaw(`${SITE_URL}data.json`, { cache: 'no-store' });
  const current = raw.generatedAt;

  fetchRaw(`${SITE_URL}data.json`, { cache: 'no-store' })
    .then(async (fresh) => {
      if (fresh.generatedAt <= current) return;
      await Filesystem.writeFile({ path: FILE, directory: Directory.Data, encoding: Encoding.UTF8, data: JSON.stringify(fresh) });
      onUpdate?.(buildDb(fresh));
    })
    .catch(() => { /* không có mạng: dùng bản đang có */ });

  return buildDb(raw);
}
