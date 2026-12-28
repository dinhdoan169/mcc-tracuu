// Phần giới thiệu app khi mở bằng trình duyệt (không phải app đã cài, không phải app iOS):
// - Điện thoại: dùng app bình thường, phần giới thiệu nằm dưới ô tìm kiếm ở màn Tra cứu.
// - Máy tính: trang giới thiệu, bên phải là app chạy thật trong khung điện thoại (iframe ?embed=1).
import { useEffect, useState } from 'react';
import { APP_STORE_URL, SUPPORT_EMAIL } from '../config';
import { canPrompt, onPwaChange, platform, promptInstall } from '../lib/pwa';
import { track } from '../lib/analytics';

const FEATURES: [string, string, string][] = [
  ['search', 'Tra theo tên cửa hàng', 'Gõ "Highlands", "Grab" hay "Bách Hóa Xanh", biết ngay thẻ nên quẹt trong số thẻ bạn có. Tìm được cả tên in trên hoá đơn.'],
  ['card', 'Chỉ so sánh thẻ bạn đang dùng', 'Tick các thẻ trong ví và chọn đúng bậc chi tiêu hoặc hạng thẻ. Kết quả là thẻ lợi nhất của chính bạn.'],
  ['mcc', 'Đúng theo MCC', 'Dùng mã ngành hàng thực tế của cửa hàng, tách riêng thanh toán online và tại quầy.'],
  ['warn', 'Cảnh báo không được hoàn', 'Biết trước giao dịch bị loại trừ như nạp ví, xăng dầu, viễn thông để không quẹt nhầm.'],
  ['cap', 'Hạn mức từng kỳ', 'Hiện rõ số tiền hoàn tối đa mỗi tháng hoặc kỳ sao kê và điều kiện giao dịch tối thiểu.'],
  ['bolt', 'Tra ngay tại quầy', 'Mở là dùng, tra được cả khi mất mạng. Thể lệ mới của ngân hàng tự cập nhật.'],
];

const STEPS: [string, string][] = [
  ['Chọn thẻ bạn đang có', 'Tick các thẻ tín dụng trong ví. Danh sách chỉ lưu trên điện thoại của bạn.'],
  ['Gõ tên cửa hàng', 'Siêu thị, quán cà phê, sàn TMĐT, hãng bay, rạp phim… đều có sẵn.'],
  ['Quẹt đúng thẻ', 'App chỉ ra thẻ lợi nhất trong ví, mức hoàn, hạn mức và các thẻ còn lại của bạn.'],
];

const FAQ: [string, string][] = [
  ['Tra cứu Cashback có mất phí không?', 'Hoàn toàn miễn phí, không quảng cáo, không cần đăng ký tài khoản.'],
  ['App có hỏi số thẻ hay thông tin cá nhân không?', 'Không. Bạn chỉ chọn tên các dòng thẻ đang có. Danh sách này lưu ngay trên điện thoại của bạn, không gửi lên máy chủ.'],
  ['MCC là gì và vì sao quan trọng?', 'MCC là mã ngành hàng ngân hàng gán cho mỗi cửa hàng khi bạn quẹt thẻ. Ngân hàng dựa vào MCC để quyết định giao dịch có được hoàn tiền và hoàn bao nhiêu. App dùng MCC thực tế của cửa hàng để tính đúng mức hoàn.'],
  ['Dữ liệu có được cập nhật không?', 'Có. Mức hoàn được tổng hợp từ thể lệ công khai của ngân hàng và cập nhật khi thể lệ thay đổi. App tự tải dữ liệu mới, bạn không cần cập nhật.'],
  ['Thẻ của tôi chưa có trong danh sách?', `Danh sách đang được bổ sung dần. Gửi tên thẻ bạn đang dùng về ${SUPPORT_EMAIL}, thẻ sẽ được ưu tiên thêm.`],
];

const STORES: [string, string][] = [
  ['shopee', 'Shopee'], ['grab', 'Grab'], ['highlands', 'Highlands Coffee'], ['winmart', 'WinMart'], ['bhx', 'Bách Hóa Xanh'],
  ['longchau', 'Nhà thuốc Long Châu'], ['vietjet', 'Vietjet Air'], ['agoda', 'Agoda'], ['cgv', 'CGV'], ['tgdd', 'Thế Giới Di Động'],
  ['starbucks', 'Starbucks'], ['circlek', 'Circle K'], ['lazada', 'Lazada'], ['xanhsm', 'Xanh SM'],
];

const ICONS: Record<string, string> = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  card: '<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10h18M7 15h4"/>',
  mcc: '<path d="M4 7h16M4 12h10M4 17h7"/><circle cx="18" cy="16" r="3"/>',
  warn: '<path d="M12 3 2.5 20h19L12 3z"/><path d="M12 10v4M12 17h.01"/>',
  cap: '<path d="M4 19V9M10 19V5M16 19v-7M22 19H2"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z"/>',
};
const FIcon = ({ name }: { name: string }) => (
  <span className="wl-ic"><svg viewBox="0 0 24 24" dangerouslySetInnerHTML={{ __html: ICONS[name] }} /></span>
);

/** Nút "Tải về trên App Store" */
export function AppStoreBadge({ from }: { from: string }) {
  if (!APP_STORE_URL) return null;
  return (
    <a className="appstore-badge" href={APP_STORE_URL} target="_blank" rel="noopener" onClick={() => track('appstore_click', { position: from })}>
      <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" aria-hidden="true">
        <path d="M16.37 12.6c-.02-2.3 1.88-3.4 1.96-3.46-1.07-1.56-2.73-1.78-3.32-1.8-1.41-.14-2.76.83-3.48.83-.72 0-1.82-.81-3-.79-1.54.02-2.97.9-3.76 2.27-1.6 2.78-.41 6.9 1.15 9.16.76 1.1 1.67 2.34 2.86 2.3 1.15-.05 1.58-.74 2.97-.74 1.38 0 1.77.74 2.98.72 1.23-.02 2.01-1.12 2.76-2.23.87-1.28 1.23-2.52 1.25-2.58-.03-.01-2.4-.92-2.42-3.66zM14.1 5.86c.63-.77 1.06-1.83.94-2.89-.91.04-2.02.61-2.67 1.37-.58.67-1.1 1.76-.96 2.8 1.02.08 2.06-.52 2.69-1.28z"/>
      </svg>
      <span><small>Tải về trên</small>App Store</span>
    </a>
  );
}

/** Khối cài app theo nền tảng: iPhone tải App Store, Android cài app từ trình duyệt */
export function GetApp() {
  const p = platform();
  const [, rerender] = useState(0);
  useEffect(() => onPwaChange(() => rerender((n) => n + 1)), []);
  const prompt = canPrompt();
  return (
    <div className="wl-get">
      <div className="wl-get-t">Mở nhanh hơn với app</div>
      <div className="wl-get-row">
        {(p === 'ios' || p === 'desktop' || p === 'inapp') && <AppStoreBadge from="mobile_landing" />}
        {p === 'android' && prompt && (
          <button className="btn-primary" style={{ width: 'auto', padding: '0 22px' }} onClick={() => { track('install_click'); promptInstall(); }}>Cài app Android</button>
        )}
      </div>
      <p className="wl-muted">
        {p === 'ios' && 'Miễn phí, chạy cả khi mất mạng, thẻ bạn chọn được lưu trong app.'}
        {p === 'android' && !prompt && 'Trên Chrome, bấm menu ⋮ rồi chọn "Thêm vào màn hình chính" để mở như app thật.'}
        {p === 'android' && prompt && 'Cài thẳng từ trình duyệt, không cần CH Play.'}
        {p === 'inapp' && 'Đang mở trong Zalo/Facebook? Mở bằng Safari hoặc Chrome để cài app.'}
        {p === 'desktop' && 'Có app cho iPhone. Trên Android, mở trang này bằng Chrome để cài app.'}
      </p>
    </div>
  );
}

function Faq() {
  return (
    <div className="wl-faq">
      {FAQ.map(([q, a], i) => (
        <details key={q} open={i === 0}><summary>{q}</summary><p>{a}</p></details>
      ))}
    </div>
  );
}

function Footer() {
  return (
    <footer className="wl-foot">
      <p>
        Liên hệ: <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> · <a href="./privacy.html">Quyền riêng tư</a> · <a href="./cua-hang/">Cửa hàng</a> · <a href="./the/">Thẻ hoàn tiền</a>
      </p>
      <p>Tra cứu Cashback không liên kết với ngân hàng nào. Mức hoàn được tổng hợp từ thể lệ công khai; mức thực tế phụ thuộc MCC ngân hàng ghi nhận và thể lệ từng thời kỳ.</p>
    </footer>
  );
}

/** Phần giới thiệu dưới màn Tra cứu, trên điện thoại */
export function MobileLanding() {
  return (
    <div className="wl">
      <GetApp />

      <div className="section-label">Vì sao nên dùng</div>
      <div className="list">
        {FEATURES.map(([ic, t, d]) => (
          <div className="row wl-feat" key={t}><FIcon name={ic} /><div className="grow"><div className="t">{t}</div><div className="s">{d}</div></div></div>
        ))}
      </div>

      <div className="section-label">Dùng trong 3 bước</div>
      <div className="list">
        {STEPS.map(([t, d], i) => (
          <div className="row wl-feat" key={t}><span className="wl-n">{i + 1}</span><div className="grow"><div className="t">{t}</div><div className="s">{d}</div></div></div>
        ))}
      </div>

      <div className="section-label">Câu hỏi thường gặp</div>
      <Faq />
      <Footer />
    </div>
  );
}

/** Trang giới thiệu trên máy tính, bên phải là app chạy thật */
export function DesktopLanding() {
  const q = new URLSearchParams(window.location.search);
  q.set('embed', '1');
  const src = `./?${q.toString()}`;
  useEffect(() => { track('desktop_landing_view'); }, []);
  return (
    <>
      <div className="sky" />
      <div className="dl">
        <header className="dl-nav">
          <a className="dl-logo" href="./"><img src="./favicon.svg" alt="" />Tra cứu Cashback</a>
          <nav><a href="#tinh-nang">Tính năng</a><a href="#cach-dung">Cách dùng</a><a href="#hoi-dap">Hỏi đáp</a></nav>
        </header>

        <div className="dl-grid">
          <div className="dl-main">
            <section className="dl-hero">
              <span className="dl-eyebrow"><i />Dành cho người có từ 2 thẻ tín dụng</span>
              <h1>Ví nhiều thẻ, <span className="dl-grad">quẹt thẻ nào lợi nhất?</span></h1>
              <p className="dl-lead">Chọn các thẻ bạn đang dùng một lần. Mỗi khi sắp thanh toán, gõ tên cửa hàng, app chỉ ra thẻ nào trong ví hoàn nhiều nhất, kèm hạn mức và những giao dịch không được hoàn.</p>
              <div className="dl-cta">
                <AppStoreBadge from="desktop_hero" />
                <span className="dl-try">← Hoặc dùng thử ngay trong khung bên phải</span>
              </div>
              <div className="dl-trust"><span>Miễn phí</span><span>Không cần đăng nhập</span><span>Không hỏi số thẻ</span></div>
            </section>

            <div className="dl-stats">
              <div><b>27.000+</b><span>tên cửa hàng</span></div>
              <div><b>20</b><span>dòng thẻ hoàn tiền</span></div>
              <div><b>13</b><span>ngân hàng</span></div>
              <div><b>3 giây</b><span>để biết thẻ nên quẹt</span></div>
            </div>

            <section id="tinh-nang">
              <div className="dl-kick">Tính năng</div>
              <h2>Không còn phải nhớ thể lệ của từng thẻ trong ví</h2>
              <div className="dl-feats">
                {FEATURES.map(([ic, t, d]) => (
                  <div className="dl-feat" key={t}><FIcon name={ic} /><h3>{t}</h3><p>{d}</p></div>
                ))}
              </div>
            </section>

            <section id="cach-dung">
              <div className="dl-kick">Cách dùng</div>
              <h2>3 bước, chưa tới 1 phút</h2>
              <ol className="dl-steps">
                {STEPS.map(([t, d]) => <li key={t}><b>{t}</b><span>{d}</span></li>)}
              </ol>
              <div className="dl-example">
                <div className="dl-kick">Ví dụ thật</div>
                <h3>Cùng một ly cà phê ở Highlands, mỗi thẻ trong ví hoàn một kiểu</h3>
                <div className="dl-cmp best"><span><b>VPBank Z JCB</b><small>Di chuyển &amp; đặt đồ ăn · tối đa 500k/kỳ</small></span><em>15%</em></div>
                <div className="dl-cmp"><span><b>HSBC Live+</b><small>Ẩm thực · tối đa 200k/tháng</small></span><em>6%</em></div>
                <div className="dl-cmp"><span><b>VPBank StepUp</b><small>Ăn uống · tối đa 200k/kỳ</small></span><em>4%</em></div>
                <div className="dl-cmp"><span><b>Vietcombank Visa Signature</b><small>Chi tiêu khác</small></span><em>0,5%</em></div>
                <p className="wl-muted">Quẹt nhầm thẻ Vietcombank ở đây, bạn chỉ được 0,5% thay vì 15%.</p>
              </div>
            </section>

            <section>
              <div className="dl-kick">Tra nhanh</div>
              <h2>Thẻ của bạn hoàn bao nhiêu ở đây?</h2>
              <div className="dl-stores">
                {STORES.map(([id, name]) => <a key={id} href={`./cua-hang/${id}/`}>{name}</a>)}
                <a href="./cua-hang/">Tất cả cửa hàng →</a>
              </div>
            </section>

            <section id="hoi-dap">
              <div className="dl-kick">Hỏi đáp</div>
              <h2>Câu hỏi thường gặp</h2>
              <Faq />
            </section>
            <Footer />
          </div>

          <aside className="dl-side">
            <div className="dl-phone"><iframe src={src} title="Tra cứu Cashback, dùng thử" /></div>
            <p className="wl-muted" style={{ textAlign: 'center' }}>App chạy thật, bấm thử ngay</p>
          </aside>
        </div>
      </div>
    </>
  );
}
