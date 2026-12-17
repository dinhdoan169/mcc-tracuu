import { useMemo, useState } from 'react';
import { cardLabel, useApp } from '../context';
import { Icon } from '../components/Icon';
import { BankLogo } from '../components/BankLogo';
import { bestOfProduct, isIssuing, rank, suggest, variantsOf, type Result } from '../lib/engine';
import { fmtRate, fmtShortMoney } from '../lib/format';
import type { Channel } from '../lib/types';
import { shareText } from '../lib/native';
import { track } from '../lib/analytics';
import { SITE_URL } from '../config';

const CHANNEL_LABEL: Record<Channel, string> = { POS: 'Tại quầy', 'E-COMMERCE': 'Online' };

export function MerchantSheet({ entityKey }: { entityKey: string }) {
  const { db, owned, openCard, goTab } = useApp();
  const entity = db.entityByKey.get(entityKey)!;
  const groups = useMemo(() => variantsOf(db, entity), [db, entity]);
  const [channel, setChannel] = useState<Channel>(groups[0].channel);
  const group = groups.find((g) => g.channel === channel) ?? groups[0];
  // Merchant quẹt ra nhiều MCC: chốt MCC chiếm tỷ lệ giao dịch cao nhất trong kênh này
  const variant = group.variants[0];

  const txn = { channel: group.channel, mcc: variant.mcc, name: variant.name };
  const ownedCards = owned.map((id) => db.cardById.get(id)!).filter(Boolean);
  const hasOwned = ownedCards.length > 0;
  // Chưa chọn thẻ: so sánh mọi sản phẩm (mỗi sản phẩm lấy bậc tốt nhất)
  const pool = hasOwned ? ownedCards : [...db.products.values()].filter((cards) => isIssuing(cards[0])).map((cards) => bestOfProduct(db, cards, txn, null).card);
  const results = rank(db, pool, txn, null);
  const best = results.filter((r) => r.best);
  const others = results.filter((r) => !r.best);
  const bestVal = best.length ? best[0].rate : 0;
  const suggestions = hasOwned ? suggest(db, owned, txn, null, bestVal) : [];

  const mccDesc = db.mcc[variant.mcc];
  const [shareMsg, setShareMsg] = useState('');
  const share = async () => {
    const top = best[0];
    const text = top
      ? `Ở ${entity.title}, quẹt ${cardLabel(top.card)} được hoàn ${fmtRate(top.rate)}${best.length > 1 ? ` (và ${best.length - 1} thẻ khác cùng mức)` : ''}. Tra thẻ hoàn tiền nhiều nhất:`
      : `Tra thẻ hoàn tiền nhiều nhất khi quẹt ở ${entity.title}:`;
    const r = await shareText(`${entity.title} · Tra cứu Cashback`, text, SITE_URL);
    if (r === 'copied') setShareMsg('Đã sao chép, dán để gửi cho bạn bè');
    if (r !== 'none') track('share_result', { merchant_name: entity.title });
  };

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

      {/* Kênh giao dịch */}
      {groups.length > 1 && (
        <div className="pill-row" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
          {groups.map((g) => (
            <button key={g.channel} className="pill" aria-pressed={g.channel === group.channel} onClick={() => setChannel(g.channel)}>
              <Icon name={g.channel === 'POS' ? 'store' : 'globe'} size={18} /> {CHANNEL_LABEL[g.channel]}
            </button>
          ))}
        </div>
      )}

      {/* MCC chốt: chiếm tỷ lệ giao dịch cao nhất */}
      <div style={{ textAlign: 'center', margin: '12px 0 4px' }}>
        <span className="label">
          {groups.length === 1 ? `${CHANNEL_LABEL[group.channel]} · ` : ''}MCC {variant.mcc}{mccDesc ? ` · ${mccDesc}` : ''}
        </span>
      </div>

      {/* Kết quả */}
      <div className="section-label">{hasOwned ? 'Nên quẹt thẻ này' : 'Thẻ hoàn nhiều nhất'}</div>
      {best.length ? best.map((r) => <Hero key={r.card.id} r={r} onOpen={() => openCard(r.card.product)} tie={best.length > 1} />) : (
        <div className="card"><p className="headline">Không thẻ nào hoàn tiền</p>
          <p className="subhead" style={{ marginTop: 4 }}>Giao dịch này bị loại trừ hoặc không được hoàn ở các thẻ {hasOwned ? 'của bạn' : 'trong dữ liệu'}.</p></div>
      )}

      {others.length > 0 && (
        <>
          <div className="section-label">{hasOwned ? 'Các thẻ khác của bạn' : 'Các thẻ khác'}</div>
          <div className="list">
            {others.map((r) => <ResultRow key={r.card.id} r={r} onOpen={() => openCard(r.card.product)} />)}
          </div>
        </>
      )}

      {suggestions.length > 0 && (
        <>
          <div className="section-label">Thẻ khác hoàn nhiều hơn</div>
          <div className="list">
            {suggestions.map((r) => <ResultRow key={r.card.id} r={r} onOpen={() => openCard(r.card.product)} showTier />)}
          </div>
        </>
      )}

      {!hasOwned && (
        <button className="btn-primary" style={{ marginTop: 20 }} onClick={() => goTab('wallet')}>Chọn thẻ bạn đang có</button>
      )}

      <button className="btn-secondary" style={{ marginTop: 12 }} onClick={share}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><Icon name="share" size={20} /> Chia sẻ kết quả</span>
      </button>
      {shareMsg && <p className="caption" style={{ textAlign: 'center', marginTop: 8 }}>{shareMsg}</p>}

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

function Hero({ r, onOpen, tie }: { r: Result; onOpen: () => void; tie: boolean }) {
  return (
    <button className="hero" style={{ width: '100%', textAlign: 'left', display: 'block' }} onClick={onOpen}>
      <span className="badge best top-badge"><Icon name="star" size={13} stroke={2} /> {tie ? 'Đồng hạng' : 'Tốt nhất'}</span>
      <div className="bank"><BankLogo card={r.card} size={24} /><span>{r.card.bank}{r.card.tier ? ` · ${r.card.tier}` : ''}</span></div>
      <div className="name">{r.card.name}</div>
      <div className="rate">
        {fmtRate(r.rate)}
      </div>
      <div className="label" style={{ marginTop: 6 }}>{r.rule?.category}</div>
      <div className="cond">
        {conditions(r).map((c) => <span key={c} className="badge">{c}</span>)}
        {r.card.status && <span className="badge warn"><Icon name="info" size={13} /> {r.card.status}</span>}
        {r.blocked.map((b) => <span key={b.note} className="badge warn"><Icon name="info" size={13} /> {b.note.split(',')[0]}: không tính {b.appliesTo.toLowerCase()}</span>)}
      </div>
      {r.card.note && <p className="note clamp3" style={{ padding: 0, marginTop: 10 }}>{r.card.note}</p>}
    </button>
  );
}

function ResultRow({ r, onOpen, showTier }: { r: Result; onOpen: () => void; showTier?: boolean }) {
  return (
    <button className="row" onClick={onOpen}>
      <BankLogo card={r.card} size={36} />
      <div className="grow">
        <div className="t">{cardLabel(r.card)}</div>
        {r.card.status && <div className="s" style={{ color: '#ffb79f' }}>{r.card.status}</div>}
        {showTier && r.card.tier && <div className="s">{r.card.tier}</div>}
        <div className="s" style={r.excluded ? { color: '#ffb79f' } : undefined}>
          {r.excluded && <Icon name="block" size={12} />} {reason(r)}
        </div>
      </div>
      <div className="v">
        {fmtRate(r.rate)}
      </div>
    </button>
  );
}
