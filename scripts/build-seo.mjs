// Tạo các trang tĩnh cho Google sau khi build app:
//   /cua-hang/<brand>/  "Quẹt thẻ nào ở <cửa hàng> hoàn tiền nhiều nhất?"
//   /the/<thẻ>/         chi tiết mức hoàn của một thẻ
//   /cua-hang/, /the/   trang danh sách
//   sitemap.xml, robots.txt
// Dùng chung bộ tính (src/lib/engine.ts) với app nên kết quả luôn khớp app.
// Chạy: node scripts/build-seo.mjs (sau vite build, đọc dist/data.json, ghi vào dist/)

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createServer } from 'vite';

const SITE = 'https://cashback.congcutienich.com';
const DIST = 'dist';

const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', configFile: false });
const { buildDb } = await vite.ssrLoadModule('/src/lib/db.ts');
const engine = await vite.ssrLoadModule('/src/lib/engine.ts');
const fmt = await vite.ssrLoadModule('/src/lib/format.ts');
await vite.close();

const raw = JSON.parse(readFileSync(join(DIST, 'data.json'), 'utf8'));
const db = buildDb(raw);
const { fmtRate, fmtShortMoney, normalize } = fmt;

const updated = new Date(raw.generatedAt);
const monthYear = `${String(updated.getMonth() + 1).padStart(2, '0')}/${updated.getFullYear()}`;
const isoDate = raw.generatedAt.slice(0, 10);

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slugify = (s) => normalize(s).replace(/\s+/g, '-');
const cardLabel = (c) => `${c.bank} ${c.name}`;
const CHANNEL = { POS: 'tại quầy', 'E-COMMERCE': 'online' };

// ---------- Dữ liệu trang ----------

const products = [...db.products.entries()].map(([id, cards]) => ({
  id, cards, first: cards[0], slug: slugify(cardLabel(cards[0])), issuing: engine.isIssuing(cards[0]),
}));
const productById = new Map(products.map((p) => [p.id, p]));
const cardUrl = (productId) => `/the/${productById.get(productId).slug}/`;

const brands = db.entities
  .filter((e) => e.kind === 'brand')
  .map((e) => {
    const id = e.key.slice(2);
    return { entity: e, id, brand: db.brands.get(id), slug: id.replace(/_/g, '-') };
  })
  .sort((a, b) => b.entity.weight - a.entity.weight);
const brandUrl = (b) => `/cua-hang/${b.slug}/`;

/** Xếp hạng mọi thẻ đang phát hành (mỗi thẻ lấy bậc tốt nhất) cho một giao dịch, giống app khi chưa chọn thẻ */
function ranking(txn) {
  const pool = products.filter((p) => p.issuing).map((p) => engine.bestOfProduct(db, p.cards, txn, null).card);
  return engine.rank(db, pool, txn, null);
}

function conditions(r) {
  const out = [];
  if (r.excluded) return [`Không hoàn: ${r.excluded.note.split('.')[0]}`];
  if (r.rule?.category) out.push(r.rule.category);
  if (r.rule?.minAmount) out.push(`GD từ ${fmtShortMoney(r.rule.minAmount)}`);
  if (r.cap?.amount) out.push(`tối đa ${fmtShortMoney(r.cap.amount)}/${r.cap.period.toLowerCase()}`);
  if (r.card.tier) out.push(r.card.tier);
  return out.length ? out : ['Không hoàn'];
}

function brandData(b) {
  const groups = engine.variantsOf(db, b.entity).map((g) => {
    const v = g.variants[0]; // nhiều MCC thì chốt MCC chiếm tỷ lệ cao nhất
    const txn = { channel: g.channel, mcc: v.mcc, name: v.name };
    const results = ranking(txn);
    return { ...g, v, results, top: results.filter((r) => r.best) };
  });
  return { ...b, groups };
}

// ---------- Khung HTML ----------

const CSS = `
:root{color-scheme:dark}*{box-sizing:border-box}
body{margin:0;background:#15154a radial-gradient(1200px 600px at 50% -10%,#2b2183,transparent);color:#ecebff;font:16px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;min-height:100vh}
a{color:#c4b5ff}main{max-width:760px;margin:0 auto;padding:20px 18px 64px}
nav.crumb{font-size:14px;color:#a8a3d6;margin-bottom:14px}nav.crumb a{color:#a8a3d6;text-decoration:none}
h1{font-size:28px;line-height:1.25;margin:4px 0 10px}h2{font-size:20px;margin:32px 0 10px}h3{font-size:17px;margin:20px 0 8px}
.lead{color:#cfcbf2}.muted{color:#a8a3d6;font-size:14px}
.box{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1);border-radius:18px;padding:16px 18px;margin:14px 0}
.hero b{font-size:22px}.rate{font-weight:700;color:#9ef0c4;white-space:nowrap}
table{width:100%;border-collapse:collapse;font-size:15px}th,td{text-align:left;padding:9px 6px;border-bottom:1px solid rgba(255,255,255,.08);vertical-align:top}
th{color:#a8a3d6;font-weight:600;font-size:13px}td small{color:#a8a3d6}
.cta{display:block;text-align:center;background:linear-gradient(135deg,#8b6cff,#5a63f0);color:#fff;text-decoration:none;font-weight:700;padding:14px;border-radius:14px;margin:22px 0}
.chips{display:flex;flex-wrap:wrap;gap:8px;padding:0;list-style:none}.chips a{display:inline-block;padding:6px 12px;border-radius:999px;background:rgba(255,255,255,.08);text-decoration:none;color:#ecebff;font-size:14px}
ul.list{padding-left:20px}footer{margin-top:40px;color:#8e89c2;font-size:13px}
`;

function page({ path, title, description, h1, crumbs = [], body, jsonLd = [] }) {
  const url = SITE + path;
  const breadcrumb = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [{ name: 'Tra cứu Cashback', path: '/' }, ...crumbs].map((c, i) => ({
      '@type': 'ListItem', position: i + 1, name: c.name, item: SITE + c.path,
    })),
  };
  const ld = [breadcrumb, ...jsonLd].map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`).join('\n');
  const html = `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
<meta name="theme-color" content="#15154a">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Tra cứu Cashback">
<meta property="og:locale" content="vi_VN">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/og-image.jpg">
<meta name="twitter:card" content="summary_large_image">
<style>${CSS}</style>
${ld}
<script async src="https://www.googletagmanager.com/gtag/js?id=G-L7T3R6EG54"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());if(/congcutienich\\.com$/.test(location.hostname))gtag('config','G-L7T3R6EG54',{cookie_domain:'auto'});</script>
</head>
<body>
<main>
<nav class="crumb"><a href="/">Tra cứu Cashback</a>${crumbs.map((c, i) => ` › ${i === crumbs.length - 1 ? esc(c.name) : `<a href="${c.path}">${esc(c.name)}</a>`}`).join('')}</nav>
<h1>${esc(h1)}</h1>
${body}
<footer>
<p>Dữ liệu tổng hợp từ thể lệ công khai của các ngân hàng, cập nhật ${monthYear}. Tra cứu Cashback không liên kết với ngân hàng nào; mức hoàn thực tế phụ thuộc MCC ngân hàng ghi nhận và thể lệ từng thời kỳ.</p>
<p><a href="/">Mở app tra cứu</a> · <a href="/cua-hang/">Cửa hàng</a> · <a href="/the/">Thẻ hoàn tiền</a> · <a href="/privacy.html">Quyền riêng tư</a></p>
</footer>
</main>
</body>
</html>
`;
  const file = join(DIST, path, 'index.html');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
  return path;
}

const faqLd = (qa) => ({
  '@context': 'https://schema.org', '@type': 'FAQPage',
  mainEntity: qa.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
});
const faqHtml = (qa) => `<h2>Câu hỏi thường gặp</h2>\n${qa.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('\n')}`;
const joinNames = (arr) => (arr.length <= 1 ? arr.join('') : `${arr.slice(0, -1).join(', ')} và ${arr.at(-1)}`);

// ---------- Trang cửa hàng ----------

const paths = ['/'];
const brandPages = brands.map(brandData);

for (const b of brandPages) {
  const name = b.entity.title;
  const main = b.groups[0];
  const topNames = main.top.map((r) => cardLabel(r.card));
  const topRate = main.top.length ? fmtRate(main.top[0].rate) : '0%';
  const mccLine = (g) => `MCC ${g.v.mcc}${db.mcc[g.v.mcc] ? ` (${db.mcc[g.v.mcc]})` : ''}`;

  const sections = b.groups.map((g) => {
    const rows = g.results.slice(0, 12).map((r, i) => `<tr><td>${i + 1}</td><td><a href="${cardUrl(r.card.product)}">${esc(cardLabel(r.card))}</a><br><small>${esc(conditions(r).join(' · '))}</small></td><td class="rate">${fmtRate(r.rate)}</td></tr>`).join('\n');
    return `<h2>Quẹt ${CHANNEL[g.channel]} ở ${esc(name)}</h2>
<p class="muted">${esc(mccLine(g))}${g.v.share < 0.999 ? `, chiếm ${Math.round(g.v.share * 100)}% giao dịch ${CHANNEL[g.channel]}` : ''}.</p>
<table><thead><tr><th>#</th><th>Thẻ</th><th>Hoàn</th></tr></thead><tbody>
${rows}
</tbody></table>`;
  }).join('\n');

  const related = brandPages.filter((x) => x !== b && x.brand.category === b.brand.category).slice(0, 12);
  const qa = [
    [`Thẻ tín dụng nào hoàn tiền nhiều nhất khi thanh toán ở ${name}?`,
      main.top.length
        ? `Khi quẹt ${CHANNEL[main.channel]} ở ${name}, ${joinNames(topNames)} hoàn cao nhất, ${topRate}. Mức này áp dụng theo ${mccLine(main)} và có thể có hạn mức hoàn mỗi kỳ.`
        : `Hiện chưa có thẻ nào trong dữ liệu hoàn tiền cho giao dịch ${CHANNEL[main.channel]} ở ${name}.`],
    [`${name} có mã MCC là gì?`,
      `Giao dịch ${b.groups.map((g) => `${CHANNEL[g.channel]} ở ${name} thường được ghi nhận ${mccLine(g)}`).join('; ')}. MCC có thể khác nhau tùy điểm bán và cổng thanh toán.`],
    [`Thanh toán ${name} qua ví điện tử có được hoàn tiền không?`,
      'Phần lớn thẻ không hoàn tiền cho giao dịch nạp tiền vào ví điện tử. Nếu thanh toán trực tiếp bằng thẻ (kể cả qua cổng VNPAY) thì vẫn tính theo MCC của cửa hàng, trừ một số thẻ có điều khoản riêng.'],
  ];

  paths.push(page({
    path: brandUrl(b),
    title: `Quẹt thẻ nào ở ${name} hoàn tiền nhiều nhất? (${monthYear})`,
    description: main.top.length
      ? `${name}: ${joinNames(topNames.slice(0, 2))} hoàn cao nhất ${topRate}. So sánh mức hoàn tiền của ${products.filter((p) => p.issuing).length} thẻ tín dụng, MCC ${main.v.mcc}, hạn mức, cập nhật ${monthYear}.`
      : `So sánh mức hoàn tiền thẻ tín dụng khi thanh toán ở ${name}, MCC ${main.v.mcc}, cập nhật ${monthYear}.`,
    h1: `Quẹt thẻ nào ở ${name} được hoàn tiền nhiều nhất?`,
    crumbs: [{ name: 'Cửa hàng', path: '/cua-hang/' }, { name, path: brandUrl(b) }],
    body: `<p class="lead">${esc(name)} thuộc nhóm ${esc(b.brand.category.toLowerCase())}. Bảng dưới xếp hạng các thẻ tín dụng hoàn tiền đang phát hành theo mức hoàn khi thanh toán ở ${esc(name)}.</p>
<div class="box hero">${main.top.length
      ? `Hoàn cao nhất (${CHANNEL[main.channel]}): <b>${main.top.map((r) => `<a href="${cardUrl(r.card.product)}">${esc(cardLabel(r.card))}</a>`).join(', ')}</b> <span class="rate">${topRate}</span>`
      : 'Chưa có thẻ nào hoàn tiền cho giao dịch này.'}</div>
<a class="cta" href="/?m=${encodeURIComponent(b.entity.key)}">Xem thẻ nào trong ví bạn hoàn nhiều nhất ở ${esc(name)}</a>
${sections}
${faqHtml(qa)}
${related.length ? `<h2>Cửa hàng cùng nhóm ${esc(b.brand.category.toLowerCase())}</h2><ul class="chips">${related.map((x) => `<li><a href="${brandUrl(x)}">${esc(x.entity.title)}</a></li>`).join('')}</ul>` : ''}`,
    jsonLd: [faqLd(qa)],
  }));
}

// ---------- Trang thẻ ----------

for (const p of products) {
  const label = cardLabel(p.first);
  const summaries = p.cards.map((c) => ({ card: c, s: engine.summarizeCard(db, c) }));
  const maxRate = Math.max(...summaries.map((x) => x.s.maxRate));
  const best = summaries[0];
  const topBrands = engine.topBrandsFor(db, best.card, best.s.defaultRate, 12);

  const tierHtml = summaries.map(({ card, s }) => {
    const rows = s.categories.map((c) => `<tr><td>${esc(c.category || (c.type === 'ALL' ? 'Chi tiêu khác' : ''))}${c.minAmount ? `<br><small>GD từ ${fmtShortMoney(c.minAmount)}</small>` : ''}</td><td class="rate">${fmtRate(c.rate)}</td><td>${c.cap?.amount ? `${fmtShortMoney(c.cap.amount)}/${esc(c.cap.period.toLowerCase())}` : '<small>Không giới hạn</small>'}</td></tr>`).join('\n');
    return `${card.tier ? `<h3>${esc(card.tier)}</h3>` : ''}<table><thead><tr><th>Danh mục</th><th>Hoàn</th><th>Tối đa</th></tr></thead><tbody>
${rows}
</tbody></table>`;
  }).join('\n');

  const exclNotes = [...new Set(best.s.exclusions.filter((e) => e.appliesTo === 'ALL').map((e) => e.note.split('.')[0]).filter(Boolean))].slice(0, 15);
  const topCats = best.s.categories.filter((c) => c.rate > 0 && c.type !== 'ALL').slice(0, 3).map((c) => `${c.category} ${fmtRate(c.rate)}`);

  const qa = [
    [`Thẻ ${label} hoàn tiền bao nhiêu?`,
      `${label} hoàn tối đa ${fmtRate(maxRate)}${topCats.length ? `, cao nhất ở ${joinNames(topCats)}` : ''}. ${p.cards.length > 1 ? `Mức hoàn chia ${p.cards.length} bậc: ${p.cards.map((c) => c.tier).join('; ')}.` : ''}`.trim()],
    ...(topBrands.length ? [[`Nên dùng thẻ ${label} ở đâu để được hoàn nhiều?`,
      `Một số cửa hàng được ${label} hoàn cao: ${topBrands.slice(0, 6).map((x) => `${x.entity.title} (${fmtRate(x.result.rate)})`).join(', ')}.`]] : []),
    ...(exclNotes.length ? [[`Thẻ ${label} không hoàn tiền cho giao dịch nào?`, `Không hoàn cho: ${exclNotes.slice(0, 8).join('; ')}.`]] : []),
  ];

  paths.push(page({
    path: cardUrl(p.id),
    title: `${label}: hoàn tiền đến ${fmtRate(maxRate)}, ở đâu được hoàn? (${monthYear})`,
    description: `Thẻ tín dụng ${label} hoàn tối đa ${fmtRate(maxRate)}${topCats.length ? ` (${topCats.join(', ')})` : ''}. Hạn mức, giao dịch bị loại trừ và cửa hàng được hoàn cao, cập nhật ${monthYear}.`,
    h1: `Thẻ ${label}: hoàn tiền bao nhiêu, quẹt ở đâu lợi nhất?`,
    crumbs: [{ name: 'Thẻ hoàn tiền', path: '/the/' }, { name: label, path: cardUrl(p.id) }],
    body: `${p.issuing ? '' : '<div class="box">Thẻ này đã ngừng phát hành mới. Thông tin dành cho người đang dùng thẻ.</div>'}
<p class="lead">${esc(p.first.note || `Mức hoàn tiền của thẻ tín dụng ${label} theo từng danh mục chi tiêu.`)}</p>
<a class="cta" href="/?the=${encodeURIComponent(p.id)}">Mở ${esc(label)} trong app tra cứu</a>
<h2>Mức hoàn theo danh mục</h2>
${tierHtml}
${topBrands.length ? `<h2>Cửa hàng được hoàn cao</h2><table><thead><tr><th>Cửa hàng</th><th>Hoàn</th></tr></thead><tbody>
${topBrands.map((x) => { const bp = brandPages.find((y) => y.entity === x.entity); return `<tr><td>${bp ? `<a href="${brandUrl(bp)}">${esc(x.entity.title)}</a>` : esc(x.entity.title)}<br><small>${esc(x.result.rule?.category ?? '')}</small></td><td class="rate">${fmtRate(x.result.rate)}</td></tr>`; }).join('\n')}
</tbody></table>` : ''}
${exclNotes.length ? `<h2>Giao dịch không được hoàn</h2><ul class="list">${exclNotes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
${faqHtml(qa)}
${p.first.source ? `<p class="muted">Nguồn: ${esc(p.first.source)}</p>` : ''}`,
    jsonLd: [faqLd(qa)],
  }));
}

// ---------- Trang danh sách ----------

const byCategory = new Map();
for (const b of brandPages) {
  const arr = byCategory.get(b.brand.category) ?? [];
  arr.push(b);
  byCategory.set(b.brand.category, arr);
}
paths.push(page({
  path: '/cua-hang/',
  title: `Quẹt thẻ nào hoàn tiền nhiều nhất ở ${brandPages.length} cửa hàng phổ biến (${monthYear})`,
  description: 'Tra mức hoàn tiền thẻ tín dụng ở siêu thị, quán cà phê, nhà hàng, sàn TMĐT, Grab, hãng bay… Biết ngay thẻ nào hoàn nhiều nhất trước khi quẹt.',
  h1: 'Cửa hàng: quẹt thẻ nào được hoàn nhiều nhất?',
  crumbs: [{ name: 'Cửa hàng', path: '/cua-hang/' }],
  body: `<p class="lead">Chọn cửa hàng để xem thẻ tín dụng nào hoàn tiền cao nhất, MCC thường gặp và hạn mức hoàn.</p>
${[...byCategory.entries()].sort((a, b) => b[1].length - a[1].length).map(([cat, arr]) => `<h2>${esc(cat)}</h2><ul class="chips">${arr.map((b) => `<li><a href="${brandUrl(b)}">${esc(b.entity.title)}</a></li>`).join('')}</ul>`).join('\n')}`,
}));

const byBank = new Map();
for (const p of products) {
  const arr = byBank.get(p.first.bank) ?? [];
  arr.push(p);
  byBank.set(p.first.bank, arr);
}
paths.push(page({
  path: '/the/',
  title: `So sánh ${products.length} thẻ tín dụng hoàn tiền tốt nhất (${monthYear})`,
  description: 'Mức hoàn tiền, hạn mức và giao dịch bị loại trừ của các thẻ tín dụng hoàn tiền: VPBank, Techcombank, VIB, HSBC, BIDV, Vietcombank, Sacombank…',
  h1: 'Thẻ tín dụng hoàn tiền: so sánh mức hoàn',
  crumbs: [{ name: 'Thẻ hoàn tiền', path: '/the/' }],
  body: `<p class="lead">Bảng tổng hợp mức hoàn tiền tối đa của từng thẻ. Bấm vào thẻ để xem chi tiết danh mục, hạn mức và cửa hàng được hoàn cao.</p>
<table><thead><tr><th>Thẻ</th><th>Hoàn tối đa</th></tr></thead><tbody>
${[...byBank.entries()].flatMap(([, arr]) => arr).map((p) => {
    const max = Math.max(...p.cards.map((c) => engine.summarizeCard(db, c).maxRate));
    return `<tr><td><a href="${cardUrl(p.id)}">${esc(cardLabel(p.first))}</a>${p.issuing ? '' : '<br><small>Ngừng phát hành mới</small>'}</td><td class="rate">${fmtRate(max)}</td></tr>`;
  }).join('\n')}
</tbody></table>`,
}));

// ---------- sitemap.xml, robots.txt ----------

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map((p) => `  <url><loc>${SITE}${p}</loc><lastmod>${isoDate}</lastmod></url>`).join('\n')}
</urlset>
`;
writeFileSync(join(DIST, 'sitemap.xml'), sitemap);
writeFileSync(join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);

console.log(`SEO: ${brandPages.length} trang cửa hàng, ${products.length} trang thẻ, ${paths.length} URL trong sitemap`);
