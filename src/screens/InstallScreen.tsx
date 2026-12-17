import { useEffect, useState } from 'react';
import { canPrompt, onPwaChange, platform, promptInstall, wasInstalled } from '../lib/pwa';
import { track } from '../lib/analytics';

/** Bước đầu của onboarding khi mở bằng trình duyệt: hướng dẫn thêm app vào màn hình chính */
export function InstallScreen({ onSkip }: { onSkip: () => void }) {
  const p = platform();
  const [, force] = useState(0);
  const [copied, setCopied] = useState(false);
  useEffect(() => onPwaChange(() => force((n) => n + 1)), []);
  useEffect(() => { track('install_guide_view', { platform: p }); }, [p]);

  const done = wasInstalled();
  const prompt = canPrompt();

  const copy = async () => {
    try { await navigator.clipboard.writeText(location.href); setCopied(true); } catch { /* bỏ qua */ }
  };

  return (
    <main className="screen install">
      <div className="topbar" />
      <img className="install-icon" src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" width={72} height={72} />
      <h1 className="screen-title">{done ? 'Đã cài xong' : 'Cài app vào màn hình chính'}</h1>
      <p className="screen-sub">
        {done
          ? 'Mở app Tra cứu Cashback từ màn hình chính để bắt đầu chọn thẻ.'
          : 'Mở nhanh như app thật, chạy toàn màn hình và tra được cả khi mất mạng. Miễn phí, không cần tải từ kho ứng dụng.'}
      </p>

      {!done && (
        <div className="card install-steps">
          {p === 'inapp' && (
            <>
              <div className="caption">Bạn đang mở link trong Zalo, Facebook hoặc Messenger. Hãy mở bằng trình duyệt trước.</div>
              <Step n={1}>Bấm nút <b>⋯</b> hoặc <b>⋮</b> ở góc trên màn hình</Step>
              <Step n={2}>Chọn <b>Mở bằng trình duyệt</b> (Safari trên iPhone, Chrome trên Android)</Step>
              <Step n={3}>Trong trình duyệt, mở lại app và làm theo hướng dẫn cài</Step>
              <button className="pill" style={{ marginTop: 4, alignSelf: 'flex-start' }} onClick={copy}>
                {copied ? 'Đã sao chép link' : 'Sao chép link app'}
              </button>
            </>
          )}
          {p === 'ios' && (
            <>
              <Step n={1}>Bấm nút <b>Chia sẻ</b> <ShareIcon /> ở thanh dưới của Safari (trên Chrome là ở thanh địa chỉ)</Step>
              <Step n={2}>Kéo xuống, chọn <b>Thêm vào MH chính</b></Step>
              <Step n={3}>Bấm <b>Thêm</b>, rồi mở app từ màn hình chính</Step>
            </>
          )}
          {p === 'android' && (prompt ? (
            <Step n={1}>Bấm <b>Cài app</b> bên dưới, rồi chọn <b>Cài đặt</b></Step>
          ) : (
            <>
              <Step n={1}>Bấm nút <b>⋮</b> ở góc trên bên phải Chrome</Step>
              <Step n={2}>Chọn <b>Thêm vào màn hình chính</b> hoặc <b>Cài đặt ứng dụng</b></Step>
              <Step n={3}>Bấm <b>Cài đặt</b>, rồi mở app từ màn hình chính</Step>
            </>
          ))}
          {p === 'desktop' && (prompt ? (
            <Step n={1}>Bấm <b>Cài app</b> bên dưới để cài lên máy tính</Step>
          ) : (
            <Step n={1}>Trên điện thoại, mở link này bằng Safari (iPhone) hoặc Chrome (Android) để cài app</Step>
          ))}
        </div>
      )}

      {p === 'ios' && !done && (
        <p className="note" style={{ marginTop: 12 }}>
          Trên iPhone, thẻ bạn chọn trong Safari không chuyển sang app đã cài, nên hãy cài trước rồi mới chọn thẻ.
        </p>
      )}

      <p className="note" style={{ marginTop: 16 }}>
        Xem nhanh không cần cài: <a href="./cua-hang/">thẻ hoàn nhiều nhất theo cửa hàng</a> · <a href="./the/">so sánh thẻ hoàn tiền</a>
      </p>

      <div className="install-actions">
        {prompt && !done && <button className="btn-primary" onClick={() => { track('install_click'); promptInstall(); }}>Cài app</button>}
        <button className={done ? 'btn-primary' : 'btn-secondary'} onClick={onSkip}>
          {done ? 'Tiếp tục trên trình duyệt' : 'Để sau, dùng trên trình duyệt'}
        </button>
      </div>
    </main>
  );
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <div className="install-step">
      <span className="install-n">{n}</span>
      <span>{children}</span>
    </div>
  );
}

function ShareIcon() {
  return (
    <svg className="inline-ic" width="16" height="18" viewBox="0 0 16 20" fill="none" stroke="currentColor" strokeWidth="1.7"
      strokeLinecap="round" strokeLinejoin="round" aria-label="biểu tượng chia sẻ" role="img">
      <path d="M8 1v12M4 5l4-4 4 4M5 8H3a1.5 1.5 0 0 0-1.5 1.5v8A1.5 1.5 0 0 0 3 19h10a1.5 1.5 0 0 0 1.5-1.5v-8A1.5 1.5 0 0 0 13 8h-2" />
    </svg>
  );
}
