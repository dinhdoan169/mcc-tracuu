import { useState } from 'react';
import type { Card } from '../lib/types';
import { Icon } from './Icon';

/** Logo tròn của ngân hàng (tải từ VietQR lúc đồng bộ dữ liệu). Không có logo thì hiện icon thẻ. */
export function BankLogo({ card, size = 40 }: { card: Pick<Card, 'bank' | 'logo'>; size?: number }) {
  const [broken, setBroken] = useState(false);
  if (!card.logo || broken) {
    return <div className="avatar" style={{ width: size, height: size }}><Icon name="card" size={Math.round(size / 2)} /></div>;
  }
  return (
    <img className="bank-logo" src={`${import.meta.env.BASE_URL}${card.logo}`} alt={card.bank}
      width={size} height={size} loading="lazy" onError={() => setBroken(true)} />
  );
}
