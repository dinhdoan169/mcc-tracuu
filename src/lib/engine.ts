// Bộ tính hoàn tiền. Logic theo tab "Hướng dẫn" trong Google Sheet:
// 1. Khớp loại trừ applies_to = ALL -> thẻ hoàn 0%.
// 2. Lấy các quy tắc khớp (MCC, CHANNEL, ALL), bỏ quy tắc bị loại trừ theo category.
// 3. Lấy mức cao nhất.

import type { Db } from './data';
import type { Cap, Card, Channel, Entity, Exclusion, Rule, Txn } from './types';

export type Result = {
  card: Card;
  rate: number;
  rule: Rule | null;
  /** Loại trừ toàn thẻ (applies_to = ALL) */
  excluded: Exclusion | null;
  /** Loại trừ chỉ bỏ một danh mục */
  blocked: Exclusion[];
  cap: Cap | null;
  /** Có quy tắc cao hơn nhưng số tiền nhập chưa đạt mức tối thiểu */
  missedMin: Rule | null;
  /** Số tiền hoàn ước tính khi người dùng nhập số tiền */
  cashback: number | null;
  best: boolean;
};

const up = (s: string) => s.toUpperCase().replace(/\s+/g, ' ').trim();

function exclusionMatches(e: Exclusion, txn: Txn): boolean {
  if (e.channel && e.channel !== txn.channel) return false;
  const name = up(txn.name);
  if (e.except?.some((x) => name.includes(x))) return false;
  if (e.type === 'MCC') return e.value === txn.mcc;
  return e.match === 'EXACT' ? name === e.value : name.includes(e.value);
}

function ruleMatches(r: Rule, txn: Txn): boolean {
  if (r.type === 'ALL') return true;
  if (r.type === 'MCC') return r.value === txn.mcc;
  // NAME: tên merchant in trên giao dịch có chứa chuỗi này (ví dụ SHOPEE, GRAB)
  if (r.type === 'NAME') return up(txn.name).includes(r.value);
  return r.value === txn.channel;
}

export function evaluate(db: Db, card: Card, txn: Txn, amount: number | null = null): Result {
  const base: Result = {
    card, rate: 0, rule: null, excluded: null, blocked: [], cap: null, missedMin: null, cashback: null, best: false,
  };
  const excl = (db.exclByProduct.get(card.product) ?? []).filter((e) => exclusionMatches(e, txn));
  const full = excl.find((e) => e.appliesTo === 'ALL');
  if (full) return { ...base, excluded: full, cashback: amount != null ? 0 : null };

  const blocked = excl.filter((e) => e.appliesTo !== 'ALL');
  const blockedCats = new Set(blocked.map((e) => e.appliesTo));
  const candidates = (db.rulesByCard.get(card.id) ?? [])
    .filter((r) => ruleMatches(r, txn) && !blockedCats.has(r.category))
    .sort((a, b) => b.rate - a.rate);

  let missedMin: Rule | null = null;
  let rule: Rule | null = null;
  for (const r of candidates) {
    if (amount != null && r.minAmount && amount < r.minAmount) {
      missedMin ??= r;
      continue;
    }
    rule = r;
    break;
  }
  const cap = rule?.capGroup ? (db.capsByCard.get(card.id) ?? []).find((c) => c.group === rule.capGroup) ?? null : null;
  const rate = rule?.rate ?? 0;
  let cashback: number | null = null;
  if (amount != null) {
    cashback = amount * rate;
    if (cap?.amount != null) cashback = Math.min(cashback, cap.amount);
  }
  return { ...base, rate, rule, blocked, cap, missedMin, cashback };
}

/** Xếp hạng các thẻ; các thẻ bằng mức cao nhất (và > 0) đều được đánh dấu best */
export function rank(db: Db, cards: Card[], txn: Txn, amount: number | null): Result[] {
  const results = cards.map((c) => evaluate(db, c, txn, amount));
  const key = (r: Result) => (amount != null ? (r.cashback ?? 0) : r.rate);
  results.sort((a, b) => key(b) - key(a) || b.rate - a.rate);
  const top = results.length ? key(results[0]) : 0;
  for (const r of results) r.best = top > 0 && Math.abs(key(r) - top) < 1e-9;
  return results;
}

/** Bậc tốt nhất của một sản phẩm; nếu nhiều bậc bằng nhau thì lấy bậc dễ đạt nhất (đứng sau trong Sheet) */
export function bestOfProduct(db: Db, cards: Card[], txn: Txn, amount: number | null): Result {
  const results = cards.map((c) => evaluate(db, c, txn, amount));
  const val = (r: Result) => (amount != null ? (r.cashback ?? 0) : r.rate);
  return results.reduce((best, r) => (val(r) >= val(best) - 1e-9 ? r : best));
}

/** Thẻ người dùng chưa có mà hoàn cao hơn thẻ tốt nhất của họ (mỗi sản phẩm lấy bậc tốt nhất) */
/** Thẻ còn mở mới được không (status chứa "Ngừng" nghĩa là không) */
export const isIssuing = (card: Card) => !/ngừng/i.test(card.status);

export function suggest(db: Db, ownedIds: string[], txn: Txn, amount: number | null, bestOwned: number): Result[] {
  const ownedProducts = new Set(ownedIds.map((id) => db.cardById.get(id)?.product));
  const out: Result[] = [];
  for (const [product, cards] of db.products) {
    if (ownedProducts.has(product)) continue;
    if (!isIssuing(cards[0])) continue; // không gợi ý thẻ đã ngừng phát hành
    const top = bestOfProduct(db, cards, txn, amount);
    const val = amount != null ? (top.cashback ?? 0) : top.rate;
    if (val > bestOwned + 1e-9) out.push(top);
  }
  out.sort((a, b) => (amount != null ? (b.cashback ?? 0) - (a.cashback ?? 0) : b.rate - a.rate));
  return out.slice(0, 3);
}

// ---------- Biến thể giao dịch của một merchant/brand ----------

export type Variant = { mcc: string; weight: number; share: number; name: string };
export type ChannelGroup = { channel: Channel; weight: number; variants: Variant[] };

export function variantsOf(db: Db, entity: Entity): ChannelGroup[] {
  const map = new Map<Channel, Map<string, { weight: number; names: Map<string, number> }>>();
  for (const i of entity.rows) {
    const [name, ch, mcc, count] = db.merchants[i];
    const channel: Channel = ch === 1 ? 'E-COMMERCE' : 'POS';
    let byMcc = map.get(channel);
    if (!byMcc) map.set(channel, (byMcc = new Map()));
    let v = byMcc.get(mcc);
    if (!v) byMcc.set(mcc, (v = { weight: 0, names: new Map() }));
    v.weight += count;
    v.names.set(name, (v.names.get(name) ?? 0) + count);
  }
  const groups: ChannelGroup[] = [];
  for (const [channel, byMcc] of map) {
    const total = [...byMcc.values()].reduce((s, v) => s + v.weight, 0);
    const variants = [...byMcc.entries()]
      .map(([mcc, v]) => ({
        mcc,
        weight: v.weight,
        share: v.weight / total,
        name: [...v.names.entries()].sort((a, b) => b[1] - a[1])[0][0],
      }))
      .sort((a, b) => b.weight - a.weight);
    groups.push({ channel, weight: total, variants });
  }
  return groups.sort((a, b) => b.weight - a.weight);
}

// ---------- Tóm tắt một thẻ (màn tra cứu thẻ) ----------

export type CategorySummary = {
  category: string;
  rate: number;
  type: Rule['type'];
  values: string[];
  cap: Cap | null;
  minAmount: number | null;
};
export type ExclusionGroup = { appliesTo: string; note: string; type: Exclusion['type']; values: string[]; source: string; channel: Exclusion['channel']; except: string[] };

export function summarizeCard(db: Db, card: Card) {
  const rules = db.rulesByCard.get(card.id) ?? [];
  const caps = db.capsByCard.get(card.id) ?? [];
  const cats = new Map<string, CategorySummary>();
  for (const r of rules) {
    const key = `${r.category}|${r.rate}|${r.type}`;
    let c = cats.get(key);
    if (!c) {
      c = {
        category: r.category, rate: r.rate, type: r.type, values: [],
        cap: caps.find((x) => x.group === r.capGroup) ?? null, minAmount: r.minAmount,
      };
      cats.set(key, c);
    }
    if (r.value) c.values.push(r.value);
  }
  const categories = [...cats.values()].sort((a, b) => b.rate - a.rate);

  const groups = new Map<string, ExclusionGroup>();
  for (const e of db.exclByProduct.get(card.product) ?? []) {
    const key = `${e.appliesTo}|${e.note}|${e.type}|${e.channel}`;
    let g = groups.get(key);
    if (!g) groups.set(key, (g = { appliesTo: e.appliesTo, note: e.note, type: e.type, values: [], source: e.source, channel: e.channel, except: e.except }));
    g.values.push(e.value);
  }
  const exclusions = [...groups.values()];
  const maxRate = categories.length ? categories[0].rate : 0;
  const defaultRate = categories.find((c) => c.type === 'ALL')?.rate ?? 0;
  return { categories, exclusions, maxRate, defaultRate, caps };
}

/** Các brand được thẻ này hoàn cao hơn mức mặc định (theo kênh/MCC phổ biến nhất của brand) */
export function topBrandsFor(db: Db, card: Card, defaultRate: number, limit = 8) {
  const out: { entity: Entity; result: Result }[] = [];
  for (const e of db.entities) {
    if (e.kind !== 'brand') continue;
    const [g] = variantsOf(db, e);
    if (!g) continue;
    const v = g.variants[0];
    const result = evaluate(db, card, { channel: g.channel, mcc: v.mcc, name: v.name });
    if (result.rate > defaultRate + 1e-9) out.push({ entity: e, result });
  }
  out.sort((a, b) => b.result.rate - a.result.rate || b.entity.weight - a.entity.weight);
  return out.slice(0, limit);
}
