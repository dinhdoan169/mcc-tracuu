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

export async function loadDb(): Promise<Db> {
  const res = await fetch(`${import.meta.env.BASE_URL}data.json`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return buildDb((await res.json()) as RawData);
}
