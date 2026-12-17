import { isNative } from './native';
import { SITE_URL } from '../config';
import type { Brand, Card, Cap, Entity, Exclusion, MerchantRow, RawData, Rule } from './types';
import { normalize, prettyName } from './format';

export type Db = {
  generatedAt: string;
  cards: Card[];
  cardById: Map<string, Card>;
  /** product_id -> các thẻ (các bậc) của sản phẩm đó, theo thứ tự trong Sheet */
  products: Map<string, Card[]>;
  rulesByCard: Map<string, Rule[]>;
  capsByCard: Map<string, Cap[]>;
  exclByProduct: Map<string, Exclusion[]>;
  brands: Map<string, Brand>;
  mcc: Record<string, string>;
  merchants: MerchantRow[];
  entities: Entity[];
  entityByKey: Map<string, Entity>;
};

function group<T>(items: T[], key: (t: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const it of items) {
    const k = key(it);
    const arr = m.get(k);
    if (arr) arr.push(it);
    else m.set(k, [it]);
  }
  return m;
}

function buildEntities(raw: RawData, brands: Map<string, Brand>): Entity[] {
  const byBrand = new Map<string, number[]>();
  const byName = new Map<string, number[]>();
  raw.merchants.forEach((m, i) => {
    const target = m[4] ? byBrand : byName;
    const key = m[4] || m[0].toUpperCase().replace(/\s+/g, ' ').trim();
    const arr = target.get(key);
    if (arr) arr.push(i);
    else target.set(key, [i]);
  });

  const entities: Entity[] = [];
  for (const [id, rows] of byBrand) {
    const b = brands.get(id);
    if (!b) continue;
    entities.push({
      key: `b:${id}`,
      kind: 'brand',
      title: b.name,
      subtitle: b.category,
      rows,
      weight: rows.reduce((s, i) => s + raw.merchants[i][3], 0),
      search: [normalize(b.name), ...b.aliases.map(normalize)],
    });
  }
  for (const [name, rows] of byName) {
    entities.push({
      key: `m:${name}`,
      kind: 'merchant',
      title: prettyName(raw.merchants[rows[0]][0]),
      subtitle: '',
      rows,
      weight: rows.reduce((s, i) => s + raw.merchants[i][3], 0),
      search: [normalize(name)],
    });
  }
  return entities;
}

export function buildDb(raw: RawData): Db {
  const brands = new Map(raw.brands.map((b) => [b.id, b]));
  const entities = buildEntities(raw, brands);
  return {
    generatedAt: raw.generatedAt,
    cards: raw.cards,
    cardById: new Map(raw.cards.map((c) => [c.id, c])),
    products: group(raw.cards, (c) => c.product),
    rulesByCard: group(raw.rules, (r) => r.card),
    capsByCard: group(raw.caps, (c) => c.card),
    exclByProduct: group(raw.exclusions, (e) => e.product),
    brands,
    mcc: raw.mcc,
    merchants: raw.merchants,
    entities,
    entityByKey: new Map(entities.map((e) => [e.key, e])),
  };
}

async function fetchRaw(url: string, init?: RequestInit): Promise<RawData> {
  const res = await fetch(url, init);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as RawData;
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
