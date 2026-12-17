import { useMemo, useState } from 'react';
import { cardLabel, useApp } from '../context';
import { Icon } from '../components/Icon';
import { BankLogo } from '../components/BankLogo';
import { bestOfProduct, rank, suggest, variantsOf, type Result } from '../lib/engine';
import { fmtMoney, fmtRate, fmtShortMoney } from '../lib/format';
import type { Channel } from '../lib/types';

const CHANNEL_LABEL: Record<Channel, string> = { POS: 'Tại quầy', 'E-COMMERCE': 'Online' };

export function MerchantSheet({ entityKey }: { entityKey: string }) {
  const { db, owned, openCard, goTab } = useApp();
  const entity = db.entityByKey.get(entityKey)!;
  const groups = useMemo(() => variantsOf(db, entity), [db, entity]);
  const [channel, setChannel] = useState<Channel>(groups[0].channel);
  const group = groups.find((g) => g.channel === channel) ?? groups[0];
  const [mccSel, setMccSel] = useState<string | null>(null);
  const variant = group.variants.find((v) => v.mcc === mccSel) ?? group.variants[0];
  const [amountText, setAmountText] = useState('');
  const amount = amountText ? parseInt(amountText.replace(/\D/g, ''), 10) || null : null;

  const txn = { channel: group.channel, mcc: variant.mcc, name: variant.name };
  const ownedCards = owned.map((id) => db.cardById.get(id)!).filter(Boolean);
  const hasOwned = ownedCards.length > 0;
  // Chưa chọn thẻ: so sánh mọi sản phẩm (mỗi sản phẩm lấy bậc tốt nhất)
  const pool = hasOwned ? ownedCards : [...db.products.values()].map((cards) => bestOfProduct(db, cards, txn, amount).card);
  const results = rank(db, pool, txn, amount);
  const best = results.filter((r) => r.best);
  const others = results.filter((r) => !r.best);
  const bestVal = best.length ? (amount != null ? best[0].cashback ?? 0 : best[0].rate) : 0;
  const suggestions = hasOwned ? suggest(db, owned, txn, amount, bestVal) : [];

  // Các MCC trong cùng kênh có cho cùng kết quả không?
  const sameAcross = group.variants.length > 1 && group.variants.every((v) => {
    const r = rank(db, pool, { channel: group.channel, mcc: v.mcc, name: v.name }, amount);
    return r.every((x, i) => x.card.id === results[i].card.id && Math.abs(x.rate - results[i].rate) < 1e-9);
  });

  const mccDesc = db.mcc[variant.mcc];

  return (
    <>
      <div style={{ textAlign: 'center', margin: '0 0 18px' }}>
        <div className="avatar lg" style={{ margin: '0 auto 10px' }}>
          {entity.title.replace(/[^\p{L}\p{N}]/gu, '').charAt(0).toUpperCase() || '#'}
        </div>
        <h2 className="title3">{entity.title}</h2>
        <p className="subhead" style={{ marginTop: 4 }}>
          {entity.kind === 'brand' ? `${entity.subtitle} · ${entity.rows.length} điểm bán trong dữ liệu` : 'Tên in trên hóa đơn quẹt thẻ'}
        </p>
      </div>

      {/* Pill chọn bối cảnh: kênh · số tiền */}
      <div className="pill-row" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
        {groups.map((g) => (
          <button key={g.channel} className="pill" aria-pressed={g.channel === group.channel}
            onClick={() => { setChannel(g.channel); setMccSel(null); }}>
            <Icon name={g.channel === 'POS' ? 'store' : 'globe'} size={18} /> {CHANNEL_LABEL[g.channel]}
          </button>
        ))}
        <label className="pill" style={{ fontWeight: 400 }}>
          <Icon name="coin" size={18} />
          <input className="amount-input" inputMode="numeric" placeholder="Số tiền (tùy chọn)" aria-label="Số tiền giao dịch"
            value={amount != null ? amount.toLocaleString('vi-VN') : ''}
            onChange={(e) => setAmountText(e.target.value)} />
        </label>
      </div>

      {/* MCC */}
      <div style={{ textAlign: 'center', margin: '12px 0 4px' }}>
        <span className="label">MCC {variant.mcc}{mccDesc ? ` · ${mccDesc}` : ''}</span>
      </div>
      {group.variants.length > 1 && (
        <>
          <div className="pill-row" style={{ justifyContent: 'center', flexWrap: 'wrap', marginTop: 6 }}>
            {group.variants.slice(0, 6).map((v) => (
              <button key={v.mcc} className="pill ghost" aria-pressed={v.mcc === variant.mcc} onClick={() => setMccSel(v.mcc)}>
                {v.mcc} <small>{Math.round(v.share * 100)}%</small>
              </button>
            ))}
          </div>
          <p className="note" style={{ textAlign: 'center', marginTop: 8 }}>
            {sameAcross
              ? 'Merchant này có nhiều MCC nhưng kết quả giống nhau.'
              : 'Merchant này quẹt ra nhiều MCC khác nhau, kết quả có thể đổi theo MCC. % là tỷ lệ trong dữ liệu.'}
          </p>
        </>
      )}

      {/* Kết quả */}
      <div className="section-label">{hasOwned ? 'Nên quẹt thẻ này' : 'Thẻ hoàn nhiều nhất'}</div>
      {best.length ? best.map((r) => <Hero key={r.card.id} r={r} amount={amount} onOpen={() => openCard(r.card.product)} tie={best.length > 1} />) : (
        <div className="card"><p className="headline">Không thẻ nào hoàn tiền</p>
          <p className="subhead" style={{ marginTop: 4 }}>Giao dịch này bị loại trừ hoặc không được hoàn ở các thẻ {hasOwned ? 'của bạn' : 'trong dữ liệu'}.</p></div>
      )}

      {others.length > 0 && (
        <>
          <div className="section-label">{hasOwned ? 'Các thẻ khác của bạn' : 'Các thẻ khác'}</div>
          <div className="list">
            {others.map((r) => <ResultRow key={r.card.id} r={r} amount={amount} onOpen={() => openCard(r.card.product)} />)}
          </div>
        </>
      )}

      {suggestions.length > 0 && (
        <>
          <div className="section-label">Thẻ khác hoàn nhiều hơn</div>
          <div className="list">
            {suggestions.map((r) => <ResultRow key={r.card.id} r={r} amount={amount} onOpen={() => openCard(r.card.product)} showTier />)}
          </div>
        </>
      )}

      {!hasOwned && (
        <button className="btn-primary" style={{ marginTop: 20 }} onClick={() => goTab('wallet')}>Chọn thẻ bạn đang có</button>
      )}

      <p className="note" style={{ marginTop: 24 }}>
        Thông tin chỉ để tham khảo. Ngân hàng xét hoàn tiền theo MCC ghi nhận thực tế và có thể đổi thể lệ, vui lòng kiểm tra lại với ngân hàng.
      </p>
    </>
  );
}

function conditions(r: Result) {
  const out: string[] = [];
  if (r.rule?.minAmount) out.push(`GD từ ${fmtShortMoney(r.rule.minAmount)}`);
  if (r.cap?.amount) out.push(`Tối đa ${fmtShortMoney(r.cap.amount)}/${r.cap.period.toLowerCase()}`);
  else if (r.rule && r.rate > 0) out.push('Không giới hạn');
  return out;
}

function reason(r: Result) {
  if (r.excluded) return `Không hoàn: ${r.excluded.note.split('.')[0]}`;
  if (r.missedMin) return `Chưa đủ ${fmtShortMoney(r.missedMin.minAmount!)} để được ${fmtRate(r.missedMin.rate)}`;
  const parts = [r.rule?.category ?? 'Không hoàn', ...conditions(r)];
  if (r.blocked.length) parts.push(`không tính vào ${r.blocked[0].appliesTo.toLowerCase()}`);
  return parts.join(' · ');
}

function Hero({ r, amount, onOpen, tie }: { r: Result; amount: number | null; onOpen: () => void; tie: boolean }) {
  return (
    <button className="hero" style={{ width: '100%', textAlign: 'left', display: 'block' }} onClick={onOpen}>
      <span className="badge best top-badge"><Icon name="star" size={13} stroke={2} /> {tie ? 'Đồng hạng' : 'Tốt nhất'}</span>
      <div className="bank"><BankLogo card={r.card} size={24} /><span>{r.card.bank}{r.card.tier ? ` · ${r.card.tier}` : ''}</span></div>
      <div className="name">{r.card.name}</div>
      <div className="rate">
        {fmtRate(r.rate)}
        {amount != null && r.cashback != null && <small>≈ {fmtMoney(r.cashback)}</small>}
      </div>
      <div className="label" style={{ marginTop: 6 }}>{r.rule?.category}</div>
      <div className="cond">
        {conditions(r).map((c) => <span key={c} className="badge">{c}</span>)}
        {r.blocked.map((b) => <span key={b.note} className="badge warn"><Icon name="info" size={13} /> {b.note.split(',')[0]}: không tính {b.appliesTo.toLowerCase()}</span>)}
      </div>
      {r.missedMin && (
        <p className="note" style={{ padding: 0, marginTop: 8 }}>Đạt {fmtShortMoney(r.missedMin.minAmount!)} sẽ được {fmtRate(r.missedMin.rate)}.</p>
      )}
      {r.card.note && <p className="note" style={{ padding: 0, marginTop: 10 }}>{r.card.note}</p>}
    </button>
  );
}

function ResultRow({ r, amount, onOpen, showTier }: { r: Result; amount: number | null; onOpen: () => void; showTier?: boolean }) {
  return (
    <button className="row" onClick={onOpen}>
      <BankLogo card={r.card} size={36} />
      <div className="grow">
        <div className="t">{cardLabel(r.card)}</div>
        {showTier && r.card.tier && <div className="s">{r.card.tier}</div>}
        <div className="s" style={r.excluded ? { color: '#ffb79f' } : undefined}>
          {r.excluded && <Icon name="block" size={12} />} {reason(r)}
        </div>
      </div>
      <div className="v">
        {fmtRate(r.rate)}
        {amount != null && r.cashback != null && <div className="label" style={{ fontWeight: 400 }}>{fmtMoney(r.cashback)}</div>}
      </div>
    </button>
  );
}
