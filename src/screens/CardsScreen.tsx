import { useMemo, useState } from 'react';
import { useApp } from '../context';
import { Icon } from '../components/Icon';
import { BankLogo } from '../components/BankLogo';
import { summarizeCard } from '../lib/engine';
import { fmtRate, normalize } from '../lib/format';

/** Tra cứu thông tin một thẻ cụ thể */
export function CardsScreen() {
  const { db, owned, openCard } = useApp();
  const [q, setQ] = useState('');
  const ownedProducts = new Set(owned.map((id) => db.cardById.get(id)?.product));

  const products = useMemo(() => [...db.products.entries()].map(([product, cards]) => {
    const maxRate = Math.max(...cards.map((c) => summarizeCard(db, c).maxRate));
    return { product, cards, first: cards[0], maxRate };
  }), [db]);
  const nq = normalize(q);
  const shown = products.filter((p) => !nq || normalize(`${p.first.bank} ${p.first.name}`).includes(nq));

  return (
    <main className="screen">
      <div className="topbar" />
      <h1 className="screen-title">Tra cứu thẻ</h1>
      <p className="screen-sub">Xem thẻ hoàn bao nhiêu, cho danh mục nào và không hoàn những gì.</p>

      <label className="search glass">
        <Icon name="search" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tên ngân hàng hoặc thẻ" aria-label="Tìm thẻ" />
      </label>

      <div className="list" style={{ marginTop: 16 }}>
        {shown.map((p) => (
          <button key={p.product} className="row" onClick={() => openCard(p.product)}>
            <BankLogo card={p.first} />
            <div className="grow">
              <div className="t">{p.first.bank} {p.first.name}</div>
              <div className="s">
                {p.first.status ? <span style={{ color: '#ffb79f' }}>{p.first.status} · </span> : null}Hoàn đến {fmtRate(p.maxRate)}
                {p.cards.length > 1 ? ` · ${p.cards.length} bậc chi tiêu` : ''}
              </div>
            </div>
            {ownedProducts.has(p.product) && <span className="badge">Trong ví</span>}
            <span className="chev"><Icon name="chevron" size={18} /></span>
          </button>
        ))}
        {!shown.length && <div className="empty">Không tìm thấy thẻ “{q}”.</div>}
      </div>
      <p className="note" style={{ marginTop: 16 }}>Dữ liệu cập nhật {new Date(db.generatedAt).toLocaleDateString('vi-VN')}.</p>
    </main>
  );
}
