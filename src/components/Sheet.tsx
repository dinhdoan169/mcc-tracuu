import { useEffect, type ReactNode } from 'react';
import { Icon } from './Icon';

/** Sheet chi tiết trượt từ dưới lên, nền chàm sáng dần về đáy, nút đóng tròn 44pt */
export function Sheet({ onClose, onBack, children, label }: {
  onClose: () => void; onBack?: () => void; children: ReactNode; label: string;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <>
      <div className="backdrop" onClick={onClose} />
      <section className="sheet" role="dialog" aria-modal="true" aria-label={label}>
        <div className="sheet-grab" />
        <div className="sheet-head">
          {onBack ? (
            <button className="round-btn glass" onClick={onBack} aria-label="Quay lại"><Icon name="back" /></button>
          ) : <span />}
          <button className="round-btn glass" onClick={onClose} aria-label="Đóng"><Icon name="close" /></button>
        </div>
        <div className="sheet-body">{children}</div>
      </section>
    </>
  );
}
