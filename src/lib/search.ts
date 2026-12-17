import type { Entity } from './types';
import { normalize } from './format';

/** Tìm brand và merchant. Brand được ưu tiên, sau đó xếp theo độ khớp và số lần xuất hiện. */
export function searchEntities(entities: Entity[], query: string, limit = 40): Entity[] {
  const q = normalize(query);
  if (!q) return [];
  const qc = q.replace(/ /g, '');
  const scored: { e: Entity; s: number }[] = [];
  for (const e of entities) {
    let best = 0;
    for (const h of e.search) {
      let s = 0;
      if (h === q) s = 100;
      else if (h.startsWith(q)) s = 80;
      else if (h.includes(` ${q}`)) s = 60;
      else if (h.includes(q)) s = 40;
      else if (qc.length >= 3 && compactWordStart(h, qc)) s = 30;
      if (s > best) best = s;
    }
    if (best) scored.push({ e, s: best + (e.kind === 'brand' ? 25 : 0) });
  }
  scored.sort((a, b) => b.s - a.s || b.e.weight - a.e.weight);
  return scored.slice(0, limit).map((x) => x.e);
}

/** "bachhoaxanh" khớp "bach hoa xanh": bỏ khoảng trắng nhưng phải bắt đầu ở đầu một từ */
function compactWordStart(h: string, qc: string): boolean {
  const words = h.split(' ');
  for (let i = 0; i < words.length; i++) {
    if (!qc.startsWith(words[i].slice(0, Math.min(words[i].length, qc.length)))) continue;
    if (words.slice(i).join('').startsWith(qc)) return true;
  }
  return false;
}
