import { useMemo, useState } from 'react';
import { useApp } from '../context';
import { Icon } from '../components/Icon';
import { BankLogo } from '../components/BankLogo';
import { searchEntities } from '../lib/search';
import { rank, variantsOf } from '../lib/engine';
import { fmtRate } from '../lib/format';
import type { Entity } from '../lib/types';
import { isBrowser } from '../lib/mode';
import { MobileLanding } from './WebLanding';

/** Màn chính: hình (ví thẻ) trước, ô tìm kiếm ở giữa, số liệu chỉ hiện khi mở chi tiết */
export function SearchScreen() {
  const { db, owned, openMerchant, goTab } = useApp();
  const [q, setQ] = useState('');
  const results = useMemo(() => searchEntities(db.entities, q), [db, q]);
  const ownedCards = useMemo(() => owned.map((id) => db.cardById.get(id)!).filter(Boolean), [db, owned]);
  const popular = useMemo(
    () => db.entities.filter((e) => e.kind === 'brand').sort((a, b) => b.weight - a.weight).slice(0, 14),
    [db],
  );

  /** Mức hoàn tốt nhất trong các thẻ người dùng có, theo kênh/MCC phổ biến nhất của merchant */
  const bestRate = (e: Entity) => {
    if (!ownedCards.length) return null;
    const [g] = variantsOf(db, e);
    const v = g.variants[0];
    return rank(db, ownedCards, { channel: g.channel, mcc: v.mcc, name: v.name }, null)[0]?.rate ?? 0;
  };

  return (
    <main className="screen">
      <div className="topbar">
        <span className="caption">Thẻ nào hoàn nhiều nhất?</span>
        <button className="pill glass" onClick={() => goTab('wallet')} aria-label="Ví thẻ của tôi">
          <Icon name="wallet" size={18} /> {owned.length} thẻ
        </button>
      </div>

      {!q && (
        <>
          {cardsFan()}
          <h1 className="title3" style={{ textAlign: 'center' }}>Sắp quẹt thẻ ở đâu?</h1>
          <p className="subhead" style={{ textAlign: 'center', margin: '6px 12px 20px' }}>
            Gõ tên cửa hàng, app chỉ ra thẻ nào trong ví của bạn hoàn nhiều nhất.
          </p>
          {!owned.length && (
            <button className="btn-primary" style={{ marginBottom: 16 }} onClick={() => goTab('wallet')}>Chọn thẻ bạn đang có</button>
          )}
        </>
      )}

      <label className="search glass" style={q ? { marginTop: 8 } : undefined}>
        <Icon name="search" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Highlands, Grab, Bách Hóa Xanh…"
          aria-label="Tìm cửa hàng"
          autoComplete="off"
          enterKeyHint="search"
        />
        {q && (
          <button className="round-btn" style={{ width: 36, height: 36 }} onClick={() => setQ('')} aria-label="Xóa">
            <Icon name="close" size={18} />
          </button>
        )}
      </label>

      {!q && (
        <>
          <div className="section-label">Hay tìm</div>
          <div className="pill-wrap">
            {popular.map((e) => (
              <button key={e.key} className="pill ghost" onClick={() => openMerchant(e.key)}>{e.title}</button>
            ))}
          </div>
          {isBrowser && <MobileLanding />}
        </>
      )}

      {q && (
        results.length ? (
          <div className="list" style={{ marginTop: 16 }}>
            {results.map((e) => {
              const r = bestRate(e);
              return (
                <button key={e.key} className="row" onClick={() => openMerchant(e.key)}>
                  <div className="avatar">{e.title.replace(/[^\p{L}\p{N}]/gu, '').charAt(0).toUpperCase() || '#'}</div>
                  <div className="grow">
                    <div className="t">{e.title}</div>
                    <div className="s">{e.kind === 'brand' ? `${e.subtitle} · ${e.rows.length} điểm bán` : merchantSub(db, e)}</div>
                  </div>
                  {r != null && <span className="v">{fmtRate(r)}</span>}
                  <span className="chev"><Icon name="chevron" size={18} /></span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="empty">
            <p className="headline" style={{ color: '#fff' }}>Chưa có “{q}” trong dữ liệu</p>
            <p>Thử gõ tên khác, ví dụ tên in trên hóa đơn quẹt thẻ.</p>
          </div>
        )
      )}
    </main>
  );

  function cardsFan() {
    const shown = ownedCards.slice(0, 3);
    const items = shown.length ? shown : [{ id: 'x', bank: 'Thêm thẻ', name: 'vào ví của bạn' }];
    return (
      <button className="cards-fan" style={{ display: 'block' }} onClick={() => goTab('wallet')} aria-label="Mở ví thẻ">
        {items.map((c, i) => {
          const n = items.length;
          const angle = n === 1 ? 0 : (i - (n - 1) / 2) * 9;
          return (
            <div key={c.id} className="mini-card" style={{ transform: `rotate(${angle}deg)`, zIndex: i }}>
              <span className="card-top"><span className="mb">{c.bank}</span>{'logo' in c && <BankLogo card={c} size={26} />}</span>
              <span className="chip-ic" />
              <span className="mn">{c.name}</span>
            </div>
          );
        })}
      </button>
    );
  }
}

function merchantSub(db: ReturnType<typeof useApp>['db'], e: Entity) {
  const [, ch, mcc] = db.merchants[e.rows[0]];
  const desc = db.mcc[mcc];
  return `${ch ? 'Online' : 'Tại quầy'} · MCC ${mcc}${desc ? ` · ${desc}` : ''}`;
}
