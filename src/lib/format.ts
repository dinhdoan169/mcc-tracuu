const pct = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });
const money = new Intl.NumberFormat('vi-VN');

/** 0.068 -> "6,8%" */
export function fmtRate(rate: number): string {
  return `${pct.format(Math.round(rate * 10000) / 100)}%`;
}

/** 600000 -> "600.000đ" */
export function fmtMoney(n: number): string {
  return `${money.format(Math.round(n))}đ`;
}

/** 600000 -> "600k", 1500000 -> "1,5tr" */
export function fmtShortMoney(n: number): string {
  if (n >= 1_000_000) return `${pct.format(n / 1_000_000)}tr`;
  if (n >= 1_000) return `${pct.format(n / 1_000)}k`;
  return money.format(n);
}

/** Bỏ dấu, viết thường, chỉ giữ chữ và số */
export function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Viết hoa chữ cái đầu mỗi từ cho tên merchant thô (viết hoa toàn bộ) */
export function prettyName(raw: string): string {
  if (raw !== raw.toUpperCase()) return raw;
  return raw.toLowerCase().replace(/(^|[\s\-_/*.(])([a-z])/g, (_, p, c) => p + c.toUpperCase());
}
