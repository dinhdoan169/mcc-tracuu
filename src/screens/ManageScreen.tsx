import { useState } from 'react';
import { useApp } from '../context';
import { Icon } from '../components/Icon';
import { Sheet } from '../components/Sheet';
import { FEEDBACK_URL } from '../config';

/** Tab Quản lý: trước mắt có gửi góp ý */
export function ManageScreen() {
  const [open, setOpen] = useState(false);
  return (
    <main className="screen">
      <div className="topbar" />
      <h1 className="screen-title">Quản lý</h1>
      <p className="screen-sub">Góp ý giúp app chính xác và đủ thẻ hơn.</p>

      <div className="list">
        <button className="row" onClick={() => setOpen(true)}>
          <span className="avatar"><Icon name="message" /></span>
          <div className="grow">
            <div className="t">Gửi góp ý</div>
            <div className="s">Báo sai mức hoàn, thiếu thẻ, thiếu cửa hàng hoặc ý tưởng mới</div>
          </div>
          <span className="chev"><Icon name="chevron" size={18} /></span>
        </button>
      </div>

      {open && (
        <Sheet onClose={() => setOpen(false)} label="Gửi góp ý">
          <FeedbackForm onDone={() => setOpen(false)} />
        </Sheet>
      )}
    </main>
  );
}

function FeedbackForm({ onDone }: { onDone: () => void }) {
  const { db, owned } = useApp();
  const [message, setMessage] = useState('');
  const [contact, setContact] = useState('');
  const [website, setWebsite] = useState(''); // ô bẫy chống spam, người dùng không thấy
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');

  const send = async () => {
    if (!message.trim() || !FEEDBACK_URL) return;
    setState('sending');
    const cards = owned.map((id) => {
      const c = db.cardById.get(id);
      return c ? `${c.bank} ${c.name}${c.tier ? ` (${c.tier})` : ''}` : id;
    }).join('; ');
    try {
      // Apps Script không trả CORS cho mọi trường hợp, nên gửi kiểu no-cors: lỗi mạng mới coi là thất bại
      await fetch(FEEDBACK_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ message, contact, cards, website, device: navigator.userAgent }),
      });
      setState('sent');
    } catch {
      setState('error');
    }
  };

  if (state === 'sent') {
    return (
      <div className="feedback-done">
        <span className="avatar big"><Icon name="check" size={28} stroke={2.2} /></span>
        <h2 className="title3">Cảm ơn bạn đã góp ý!</h2>
        <p className="subhead">Góp ý đã được gửi tới người quản lý app.</p>
        <button className="btn-primary" style={{ marginTop: 20 }} onClick={onDone}>Đóng</button>
      </div>
    );
  }

  return (
    <div className="feedback">
      <h2 className="title3">Gửi góp ý</h2>
      <p className="subhead" style={{ marginTop: 4 }}>Ví dụ: “Highlands quẹt VPBank StepUp không được hoàn”, “Thêm thẻ OCB…”.</p>

      <label className="field">
        <span className="label">Nội dung góp ý</span>
        <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={6} maxLength={2000}
          placeholder="Bạn muốn góp ý điều gì?" />
      </label>
      <label className="field">
        <span className="label">Liên hệ (không bắt buộc)</span>
        <input value={contact} onChange={(e) => setContact(e.target.value)} maxLength={200}
          placeholder="Email, SĐT hoặc Zalo để được phản hồi" />
      </label>
      <input className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={website} onChange={(e) => setWebsite(e.target.value)} />

      <p className="caption" style={{ margin: '4px 2px 16px' }}>Góp ý kèm danh sách thẻ trong ví và loại thiết bị để dễ kiểm tra.</p>
      {state === 'error' && <p className="note" style={{ color: '#ffb4a0', marginBottom: 12 }}>Chưa gửi được. Kiểm tra kết nối mạng rồi thử lại.</p>}
      {!FEEDBACK_URL && <p className="note" style={{ marginBottom: 12 }}>Tính năng gửi góp ý đang được thiết lập, bạn quay lại sau nhé.</p>}
      <button className="btn-primary" disabled={!message.trim() || state === 'sending' || !FEEDBACK_URL} onClick={send}>
        {state === 'sending' ? 'Đang gửi…' : 'Gửi góp ý'}
      </button>
    </div>
  );
}
