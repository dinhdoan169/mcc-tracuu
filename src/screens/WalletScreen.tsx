import { useState } from 'react';
import { useApp } from '../context';
import { normalize } from '../lib/format';
import { track } from '../lib/analytics';
import { tap } from '../lib/native';
import { Icon } from '../components/Icon';
import { BankLogo } from '../components/BankLogo';

/** Chọn các thẻ đang có. Lần đầu mở app, màn này là bước làm quen. */
export function WalletScreen({ onboarding, onDone }: { onboarding?: boolean; onDone?: () => void }) {
  const { db, owned, setOwned, openCard } = useApp();
  const [q, setQ] = useState('');
  const nq = normalize(q);
  const products = [...db.products.entries()]
    .filter(([, cards]) => !nq || normalize(`${cards[0].bank} ${cards[0].name}`).includes(nq));

  const toggle = (product: string) => {
    tap();
    const cards = db.products.get(product)!;
    const has = cards.some((c) => owned.includes(c.id));
    const rest = owned.filter((id) => !cards.some((c) => c.id === id));
    // Thẻ có nhiều bậc: mặc định chọn bậc giữa (thường gặp nhất)
    setOwned(has ? rest : [...rest, cards[Math.min(1, cards.length - 1)].id]);
    track(has ? 'remove_card' : 'add_card', { card_product: product, card_name: `${cards[0].bank} ${cards[0].name}` });
  };
  const setTier = (product: string, id: string) => {
    tap();
    const cards = db.products.get(product)!;
    setOwned([...owned.filter((x) => !cards.some((c) => c.id === x)), id]);
  };

  return (
    <main className="screen">
      <div className="topbar" />
      <h1 className="screen-title">{onboarding ? 'Bạn đang có thẻ nào?' : 'Ví thẻ của tôi'}</h1>
      <p className="screen-sub">
        Chọn các thẻ tín dụng bạn có. App chỉ gợi ý trong các thẻ này. Danh sách lưu trên máy bạn, không cần đăng nhập.
      </p>

      <label className="search glass" style={{ marginBottom: 16 }}>
        <Icon name="search" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm ngân hàng hoặc tên thẻ" aria-label="Tìm thẻ" />
        {q && <button className="round-btn" onClick={() => setQ('')} aria-label="Xóa tìm kiếm"><Icon name="close" size={18} /></button>}
      </label>

      {products.length === 0 && <p className="note">Không thấy thẻ nào khớp “{q}”.</p>}
      <div className="list" style={products.length ? undefined : { display: 'none' }}>
        {products.map(([product, cards]) => {
          const sel = cards.find((c) => owned.includes(c.id));
          const first = cards[0];
          return (
            <div key={product}>
              <div className="row">
                <button className={`check${sel ? ' on' : ''}`} onClick={() => toggle(product)} role="checkbox" aria-checked={!!sel}
                  aria-label={`${first.bank} ${first.name}`}>
                  {sel && <Icon name="check" size={16} stroke={2.4} />}
                </button>
                <BankLogo card={first} size={36} />
                <button className="grow" style={{ textAlign: 'left' }} onClick={() => toggle(product)}>
                  <div className="t">{first.bank} {first.name}</div>
                  {cards.length > 1 && <div className="s">{sel ? sel.tier : `${cards.length} bậc, chọn bậc của bạn`}</div>}
                </button>
                <button className="round-btn" onClick={() => openCard(product)} aria-label={`Xem chi tiết ${first.bank} ${first.name}`}>
                  <Icon name="info" size={20} />
                </button>
              </div>
              {sel && cards.length > 1 && (
                <div style={{ padding: '0 16px 14px' }}>
                  <div className="caption" style={{ marginBottom: 6 }}>Bậc chi tiêu hoặc hạng thẻ của bạn</div>
                  <div className="pill-wrap">
                    {cards.map((c) => (
                      <button key={c.id} className="pill ghost" aria-pressed={c.id === sel.id} onClick={() => setTier(product, c.id)}>
                        {c.tier.replace('Chi tiêu ', '').replace('/kỳ', '')}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <p className="note" style={{ marginTop: 14 }}>Chưa có thẻ của bạn? Danh sách thẻ sẽ được bổ sung dần.</p>

      {onboarding && (
        <div className="bottom-cta">
          <button className="btn-primary" onClick={onDone}>{owned.length ? `Xong, đã chọn ${owned.length} thẻ` : 'Bỏ qua, xem tất cả thẻ'}</button>
        </div>
      )}
    </main>
  );
}
