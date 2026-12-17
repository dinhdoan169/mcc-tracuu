import { useMemo, useState } from 'react';
import { useApp } from '../context';
import { Icon } from '../components/Icon';
import { BankLogo } from '../components/BankLogo';
import { summarizeCard, topBrandsFor, type CategorySummary, type ExclusionGroup } from '../lib/engine';
import { fmtRate, fmtShortMoney } from '../lib/format';

export function CardSheet({ product }: { product: string }) {
  const { db, owned, setOwned, openMerchant } = useApp();
  const cards = db.products.get(product)!;
  const ownedTier = cards.find((c) => owned.includes(c.id));
  const [cardId, setCardId] = useState(ownedTier?.id ?? cards[Math.min(1, cards.length - 1)].id);
  const card = cards.find((c) => c.id === cardId)!;
  const sum = useMemo(() => summarizeCard(db, card), [db, card]);
  const brands = useMemo(() => topBrandsFor(db, card, sum.defaultRate), [db, card, sum.defaultRate]);
  const inWallet = !!ownedTier;

  const toggleWallet = () => {
    const rest = owned.filter((id) => !cards.some((c) => c.id === id));
    setOwned(inWallet && ownedTier?.id === card.id ? rest : [...rest, card.id]);
  };

  const fullExcl = sum.exclusions.filter((e) => e.appliesTo === 'ALL');
  const partialExcl = sum.exclusions.filter((e) => e.appliesTo !== 'ALL');

  return (
    <>
      <div className="mini-card" style={{ position: 'relative', left: 0, top: 0, margin: '4px auto 18px', width: 230, height: 140 }}>
        <span className="card-top"><span className="mb">{card.bank}</span><BankLogo card={card} size={30} /></span>
        <span className="chip-ic" />
        <span className="mn">{card.name}</span>
      </div>
      <h2 className="title3" style={{ textAlign: 'center' }}>{card.bank} {card.name}</h2>
      {card.status && (
        <p style={{ textAlign: 'center', marginTop: 8 }}>
          <span className="badge warn"><Icon name="info" size={13} /> {card.status === 'Chưa xác minh' ? 'Chưa xác minh với thể lệ gốc, vui lòng kiểm tra lại với ngân hàng' : card.status}</span>
        </p>
      )}

      {cards.length > 1 && (
        <>
          <p className="subhead" style={{ textAlign: 'center', margin: '6px 0 10px' }}>Mức hoàn tùy tổng chi tiêu mỗi kỳ sao kê</p>
          <div className="pill-row" style={{ justifyContent: 'center', flexWrap: 'wrap' }}>
            {cards.map((c) => (
              <button key={c.id} className="pill ghost" aria-pressed={c.id === card.id} onClick={() => setCardId(c.id)}>
                {c.tier.replace('Chi tiêu ', '')}
              </button>
            ))}
          </div>
        </>
      )}

      <div className="tiles" style={{ marginTop: 18 }}>
        <div className="tile"><span className="label">Hoàn cao nhất</span><span className="val">{fmtRate(sum.maxRate)}</span></div>
        <div className="tile"><span className="label">Chi tiêu khác</span><span className="val">{fmtRate(sum.defaultRate)}</span></div>
      </div>

      <button className={inWallet && ownedTier?.id === card.id ? 'pill on' : 'pill'} style={{ width: '100%', justifyContent: 'center', height: 44, marginTop: 12 }} onClick={toggleWallet}>
        <Icon name={inWallet && ownedTier?.id === card.id ? 'check' : 'plus'} size={18} />
        {inWallet && ownedTier?.id === card.id ? 'Đang có trong ví' : inWallet ? 'Đổi sang bậc này' : 'Thêm vào ví của tôi'}
      </button>

      <div className="section-label">Danh mục hoàn tiền</div>
      <div className="list">
        {sum.categories.map((c) => <CategoryRow key={`${c.category}${c.rate}`} c={c} />)}
      </div>

      {sum.caps.length > 0 && (
        <>
          <div className="section-label">Hạn mức hoàn tối đa</div>
          <div className="list">
            {sum.caps.map((c) => (
              <div key={c.group} className="row">
                <div className="grow">
                  <div className="t">{fmtShortMoney(c.amount ?? 0)} / {c.period.toLowerCase()}</div>
                  <div className="s">{c.note || `Cho ${sum.categories.filter((x) => x.cap?.group === c.group).map((x) => x.category.toLowerCase()).join(', ')}`}</div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {brands.length > 0 && (
        <>
          <div className="section-label">Cửa hàng được hoàn cao</div>
          <div className="list">
            {brands.map(({ entity, result }) => (
              <button key={entity.key} className="row" onClick={() => openMerchant(entity.key)}>
                <div className="grow">
                  <div className="t">{entity.title}</div>
                  <div className="s">{result.rule?.category}</div>
                </div>
                <span className="v">{fmtRate(result.rate)}</span>
                <span className="chev"><Icon name="chevron" size={18} /></span>
              </button>
            ))}
          </div>
        </>
      )}

      {fullExcl.length > 0 && (
        <>
          <div className="section-label">Không được hoàn tiền</div>
          <div className="list">{fullExcl.map((e) => <ExclRow key={e.note + e.type} e={e} />)}</div>
        </>
      )}
      {partialExcl.length > 0 && (
        <>
          <div className="section-label">Chỉ mất mức ưu đãi, vẫn được mức thường</div>
          <div className="list">{partialExcl.map((e) => <ExclRow key={e.note + e.type} e={e} />)}</div>
        </>
      )}

      {card.note && (
        <>
          <div className="section-label">Lưu ý</div>
          <div className="card"><p className="subhead" style={{ color: '#fff' }}>{card.note}</p></div>
        </>
      )}
      <p className="note" style={{ marginTop: 16 }}>Nguồn: {card.source}. Ngân hàng có thể thay đổi thể lệ bất cứ lúc nào.</p>
    </>
  );
}

function CategoryRow({ c }: { c: CategorySummary }) {
  const { db } = useApp();
  const [open, setOpen] = useState(false);
  const expandable = c.type === 'MCC' || c.type === 'NAME';
  const scope = c.type === 'ALL' ? 'Mọi giao dịch còn lại'
    : c.type === 'CHANNEL' ? (c.values.includes('POS') ? 'Mọi giao dịch tại quầy' : 'Mọi giao dịch online')
    : c.type === 'NAME' ? `${c.values.length} cửa hàng` : `${c.values.length} mã MCC`;
  const sub = [
    scope,
    c.minAmount ? `GD từ ${fmtShortMoney(c.minAmount)}` : '',
    c.cap?.amount ? `tối đa ${fmtShortMoney(c.cap.amount)}` : 'không giới hạn',
  ].filter(Boolean).join(' · ');
  return (
    <>
      <button className="row" onClick={() => expandable && setOpen(!open)} aria-expanded={expandable ? open : undefined}>
        <div className="grow">
          <div className="t">{c.category}</div>
          <div className="s">{sub}</div>
        </div>
        <span className="v">{fmtRate(c.rate)}</span>
        {expandable && <span className="chev" style={{ transform: open ? 'rotate(90deg)' : undefined }}><Icon name="chevron" size={18} /></span>}
      </button>
      {open && (
        <div className="chips">
          {c.values.map((v) => <span key={v} className="chip"><b>{v}</b>{c.type === 'MCC' ? db.mcc[v] ?? '' : ''}</span>)}
        </div>
      )}
    </>
  );
}

function ExclRow({ e }: { e: ExclusionGroup }) {
  const { db } = useApp();
  const [open, setOpen] = useState(false);
  const what = e.type === 'MCC'
    ? e.values.length === 1 ? `MCC ${e.values[0]}` : `${e.values.length} mã MCC`
    : `Tên: ${e.values.join(', ')}`;
  return (
    <>
      <button className="row" onClick={() => setOpen(!open)} aria-expanded={open}>
        <div className="grow">
          <div className="t" style={{ whiteSpace: 'normal' }}>{e.note.split('.')[0]}</div>
          <div className="s">
            {what}{e.channel ? ` · chỉ ${e.channel === 'POS' ? 'tại quầy' : 'online'}` : ''}
            {e.appliesTo !== 'ALL' ? ` · không tính vào ${e.appliesTo.toLowerCase()}` : ''}
          </div>
        </div>
        <span className="chev" style={{ transform: open ? 'rotate(90deg)' : undefined }}><Icon name="chevron" size={18} /></span>
      </button>
      {open && (
        <div className="chips">
          {e.type === 'MCC' && e.values.map((v) => <span key={v} className="chip"><b>{v}</b>{db.mcc[v] ?? ''}</span>)}
          {e.note.includes('.') && <span className="chip">{e.note.split('.').slice(1).join('.').trim()}</span>}
          {e.except.length > 0 && <span className="chip">Trừ: {e.except.join(', ')}</span>}
          <span className="chip">Nguồn: {e.source}</span>
        </div>
      )}
    </>
  );
}
