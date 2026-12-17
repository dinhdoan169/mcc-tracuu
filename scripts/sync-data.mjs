// Đồng bộ dữ liệu từ Google Sheet sang public/data.json.
//
// Cách dùng:
//   node scripts/sync-data.mjs              -> tải từ Google Sheet (cần chia sẻ "Bất kỳ ai có đường liên kết")
//   node scripts/sync-data.mjs --dir data-snapshot   -> đọc các file CSV trong thư mục (mỗi tab một file)
//
// Script tự gán brand cho từng merchant theo tab brand_keywords, nên app không phải tính lại.

import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const config = JSON.parse(await readFile(path.join(ROOT, 'scripts/sheet.config.json'), 'utf8'));
const TABS = Object.keys(config.tabs);

// ---------- Đọc CSV ----------
function parseCSV(text) {
  const rows = [];
  let row = [], field = '', inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((v) => v.trim() !== ''));
}

function toObjects(rows) {
  const [header, ...body] = rows;
  const keys = header.map((h) => h.trim());
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? '').trim()])));
}

async function loadTab(tab, dir) {
  if (dir) return toObjects(parseCSV(await readFile(path.join(dir, `${tab}.csv`), 'utf8')));
  const url = `https://docs.google.com/spreadsheets/d/${config.sheetId}/export?format=csv&gid=${config.tabs[tab]}`;
  const res = await fetch(url, { redirect: 'follow' });
  const text = await res.text();
  if (!res.ok || text.trimStart().startsWith('<')) {
    throw new Error(`Không tải được tab "${tab}" (HTTP ${res.status}). Kiểm tra Sheet đã chia sẻ "Bất kỳ ai có đường liên kết đều có thể xem" chưa.`);
  }
  return toObjects(parseCSV(text));
}

// ---------- Chuẩn hóa số (chấp nhận cả kiểu Việt "10,5%" / "600.000" lẫn kiểu Anh "10.5%" / "600,000") ----------
function parseRate(s) {
  if (!s) return 0;
  const isPct = s.includes('%');
  let t = s.replace('%', '').trim();
  if (t.includes(',') && t.includes('.')) t = t.replace(/\./g, '').replace(',', '.');
  else t = t.replace(',', '.');
  const n = parseFloat(t);
  if (Number.isNaN(n)) return 0;
  return isPct || n > 1 ? n / 100 : n;
}
function parseAmount(s) {
  if (!s) return null;
  const digits = s.replace(/[^\d]/g, '');
  return digits ? parseInt(digits, 10) : null;
}
const mcc = (s) => (s ? s.replace(/\D/g, '').padStart(4, '0') : '');
const upper = (s) => s.toUpperCase().replace(/\s+/g, ' ').trim();

// ---------- Gán brand ----------
function buildMatcher(keywords) {
  const list = keywords
    .filter((k) => k.keyword && k.brand_id)
    .map((k) => ({ kw: upper(k.keyword), brand: k.brand_id, match: (k.match || 'CONTAINS').toUpperCase() }));
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  for (const k of list) {
    if (k.match === 'WORD') k.re = new RegExp(`(?<![A-Z0-9])${esc(k.kw)}(?![A-Z0-9])`);
  }
  return (name) => {
    const u = upper(name);
    const stripped = u.replace(/^[^A-Z]*/, '');
    let best = null;
    for (const k of list) {
      let pos;
      if (k.match === 'WORD') { const m = k.re.exec(u); pos = m ? m.index : -1; }
      else if (k.match === 'START') pos = stripped.startsWith(k.kw) ? 0 : -1;
      else pos = u.indexOf(k.kw);
      if (pos >= 0 && (!best || pos < best.pos || (pos === best.pos && k.kw.length > best.len))) {
        best = { pos, len: k.kw.length, brand: k.brand };
      }
    }
    return best ? best.brand : '';
  };
}

// ---------- Chạy ----------
const dirArg = process.argv.indexOf('--dir');
const dir = dirArg > -1 ? path.resolve(process.argv[dirArg + 1]) : null;
const t = {};
for (const tab of TABS) {
  t[tab] = await loadTab(tab, dir);
  console.log(`  ${tab}: ${t[tab].length} dòng`);
}

const brandIds = new Set(t.brands.map((b) => b.brand_id));
const findBrand = buildMatcher(t.brand_keywords);
const warnings = [];

const merchants = t.merchants
  .filter((m) => m.raw_name)
  .map((m) => {
    const ov = (m.brand_override || '').trim();
    let brand = ov && ov.toUpperCase() !== 'NONE' ? ov : ov.toUpperCase() === 'NONE' ? '' : findBrand(m.raw_name);
    if (brand && !brandIds.has(brand)) { warnings.push(`merchant "${m.raw_name}" gán brand không tồn tại: ${brand}`); brand = ''; }
    const channel = upper(m.channel) === 'E-COMMERCE' ? 1 : 0;
    return [m.raw_name, channel, mcc(m.mcc), parseInt(m.count, 10) || 1, brand];
  });

const cardIds = new Set(t.cards.map((c) => c.card_id));
for (const r of t.rules) if (!cardIds.has(r.card_id)) warnings.push(`rules: card_id không tồn tại ${r.card_id}`);

// ---------- Logo ngân hàng (nguồn: VietQR, https://www.vietqr.io/api-bank) ----------
// Tải logo tròn về public/banks/, thu nhỏ còn 128px để app nhẹ và chạy được offline.
// Khớp theo cột bank_code trong tab cards (nếu có, ví dụ VCB), không thì theo tên ngân hàng.
const key = (s) => (s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const exists = (f) => access(f).then(() => true, () => false);
const bankLogo = {};
{
  let list = [];
  try {
    const res = await fetch('https://api.vietqr.io/v2/banks');
    list = (await res.json()).data || [];
  } catch (e) {
    console.warn('Không tải được danh sách ngân hàng VietQR, dùng logo đã có:', e.message);
  }
  const { default: sharp } = await import('sharp').catch(() => ({ default: null }));
  await mkdir(path.join(ROOT, 'public/banks'), { recursive: true });
  const wanted = new Map(t.cards.map((c) => [c.bank, c.bank_code || '']));
  for (const [bank, code] of wanted) {
    const k = key(code || bank);
    const b = list.find((x) => [x.code, x.shortName, x.short_name].some((v) => key(v) === k));
    const fileCode = (b?.code || code || bank).replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    const rel = `banks/${fileCode}.png`;
    const file = path.join(ROOT, 'public', rel);
    if (b && sharp) {
      try {
        const img = await fetch(b.roundLogo || b.logo);
        const buf = Buffer.from(await img.arrayBuffer());
        await sharp(buf).resize(128, 128, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png({ compressionLevel: 9, palette: true }).toFile(file);
      } catch (e) {
        warnings.push(`logo ${bank}: tải lỗi (${e.message})`);
      }
    } else if (list.length && !b) {
      warnings.push(`logo: không tìm thấy ngân hàng "${bank}" trên VietQR, thêm cột bank_code (ví dụ VCB) trong tab cards`);
    }
    if (await exists(file)) bankLogo[bank] = rel;
  }
}

const data = {
  generatedAt: new Date().toISOString(),
  cards: t.cards.map((c) => ({
    id: c.card_id, product: c.product_id || c.card_id, bank: c.bank, name: c.card_name,
    tier: c.tier || '', note: c.note || '', source: c.source || '', status: c.status || '', logo: bankLogo[c.bank] || '',
  })),
  caps: t.caps.map((c) => ({
    card: c.card_id, group: c.cap_group, amount: parseAmount(c.cap_amount), period: c.period || '', note: c.note || '',
  })),
  rules: t.rules.map((r) => ({
    card: r.card_id, type: upper(r.type), value: upper(r.type) === 'MCC' ? mcc(r.value) : upper(r.value),
    rate: parseRate(r.rate), category: r.category, capGroup: r.cap_group || '',
    minAmount: parseAmount(r.min_amount), note: r.note || '',
  })),
  exclusions: t.exclusions.map((e) => ({
    product: e.product_id, type: upper(e.type), value: upper(e.type) === 'MCC' ? mcc(e.value) : upper(e.value),
    match: (e.match || 'CONTAINS').toUpperCase(), appliesTo: e.applies_to || 'ALL', note: e.note || '', source: e.source || '',
    // channel: chỉ loại trừ ở kênh này (POS / E-COMMERCE), để trống = mọi kênh
    channel: upper(e.channel || ''),
    // except: tên merchant chứa một trong các chuỗi này thì không bị loại trừ (cách nhau bằng dấu phẩy)
    except: (e.except || '').split(',').map(upper).filter(Boolean),
  })),
  brands: t.brands.map((b) => ({
    id: b.brand_id, name: b.brand_name, category: b.category,
    aliases: (b.aliases || '').split(',').map((s) => s.trim()).filter(Boolean),
  })),
  mcc: Object.fromEntries(t.mcc_info.map((m) => [mcc(m.mcc), m.description])),
  // [tên gốc, kênh (0 = POS, 1 = E-COMMERCE), mcc, số lần, brand_id]
  merchants,
};

await mkdir(path.join(ROOT, 'public'), { recursive: true });
await writeFile(path.join(ROOT, 'public/data.json'), JSON.stringify(data));
const branded = merchants.filter((m) => m[4]).length;
console.log(`Đã ghi public/data.json: ${merchants.length} merchant, ${branded} có brand.`);
if (warnings.length) console.warn('Cảnh báo:\n  ' + warnings.slice(0, 20).join('\n  '));
