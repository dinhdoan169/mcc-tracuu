import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Ctx, type AppCtx, type Tab } from './context';
import { loadDb, type Db } from './lib/data';
import { useOwnedCards } from './lib/storage';
import { Icon } from './components/Icon';
import { Sheet } from './components/Sheet';
import { SearchScreen } from './screens/SearchScreen';
import { CardsScreen } from './screens/CardsScreen';
import { WalletScreen } from './screens/WalletScreen';
import { ManageScreen } from './screens/ManageScreen';
import { SHOW_MANAGE_TAB } from './config';
import { MerchantSheet } from './screens/MerchantSheet';
import { CardSheet } from './screens/CardSheet';
import { InstallScreen } from './screens/InstallScreen';
import { isStandalone } from './lib/pwa';
import { isBrowser, isDesktopLanding, isEmbed } from './lib/mode';
import { DesktopLanding } from './screens/WebLanding';
import { track } from './lib/analytics';

type SheetItem = { type: 'merchant'; key: string } | { type: 'card'; product: string };

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'search', label: 'Tra cứu', icon: 'search' },
  { id: 'cards', label: 'Thẻ', icon: 'card' },
  { id: 'wallet', label: 'Ví', icon: 'wallet' },
  { id: 'manage', label: 'Quản lý', icon: 'sliders' },
].filter((t) => SHOW_MANAGE_TAB || t.id !== 'manage') as { id: Tab; label: string; icon: string }[];

// Link từ trang SEO: ?m=<merchant key> hoặc ?the=<product id> mở thẳng màn chi tiết
const deepLink = (() => {
  const q = new URLSearchParams(window.location.search);
  const m = q.get('m');
  const the = q.get('the');
  return m ? { type: 'merchant' as const, key: m } : the ? { type: 'card' as const, product: the } : null;
})();

export default function App() {
  if (isDesktopLanding) return <DesktopLanding />;
  return <MainApp />;
}

function MainApp() {
  const [db, setDb] = useState<Db | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ownedRaw, setOwnedRaw] = useOwnedCards();
  // Chỉ quyết định một lần lúc mở app, để việc chọn thẻ trong lúc onboarding không thoát màn hình
  // Mở bằng trình duyệt thì vào thẳng màn Tra cứu (kiêm trang giới thiệu), chọn thẻ sau
  const [onboarding, setOnboarding] = useState(() => ownedRaw === null && !isBrowser && !isEmbed);
  // Mở bằng trình duyệt thì bước đầu là hướng dẫn cài app; mở từ app đã cài thì bỏ qua
  const [installStep, setInstallStep] = useState(() => onboarding && !isStandalone() && !deepLink);
  const [tab, setTab] = useState<Tab>('search');
  const [sheets, setSheets] = useState<SheetItem[]>([]);

  useEffect(() => {
    loadDb(setDb).then(setDb).catch((e) => { setError(String(e)); track('data_error', { message: String(e).slice(0, 90) }); });
  }, []);

  const push = useCallback((s: SheetItem) => setSheets((st) => [...st, s]), []);
  const closeAll = useCallback(() => setSheets([]), []);
  const back = useCallback(() => setSheets((st) => st.slice(0, -1)), []);

  // Bỏ các thẻ không còn trong dữ liệu (ví dụ Sheet đổi card_id)
  const owned = useMemo(
    () => (db && ownedRaw ? ownedRaw.filter((id) => db.cardById.has(id)) : ownedRaw ?? []),
    [db, ownedRaw],
  );

  const ctx: AppCtx | null = useMemo(() => db && {
    db,
    owned,
    setOwned: (ids) => setOwnedRaw(ids),
    openMerchant: (key) => {
      const e = db.entityByKey.get(key);
      track('view_merchant', { merchant_name: e?.title, merchant_kind: e?.kind });
      push({ type: 'merchant', key });
    },
    openCard: (product) => {
      const c = db.products.get(product)?.[0];
      track('view_card', { card_product: product, card_name: c ? `${c.bank} ${c.name}` : undefined });
      push({ type: 'card', product });
    },
    goTab: (t) => { setSheets([]); setTab(t); window.scrollTo(0, 0); track('tab_view', { tab: t }); },
  }, [db, owned, push, setOwnedRaw]);

  const deepLinkDone = useRef(false);
  useEffect(() => {
    if (!ctx || !deepLink || deepLinkDone.current) return;
    deepLinkDone.current = true;
    if (deepLink.type === 'merchant' && ctx.db.entityByKey.has(deepLink.key)) ctx.openMerchant(deepLink.key);
    if (deepLink.type === 'card' && ctx.db.products.has(deepLink.product)) ctx.openCard(deepLink.product);
    window.history.replaceState(null, '', window.location.pathname);
  }, [ctx]);

  // Hướng dẫn cài không cần dữ liệu nên hiện ngay, không chờ tải
  if (onboarding && installStep) {
    return <Shell><InstallScreen onSkip={() => { setInstallStep(false); window.scrollTo(0, 0); track('install_skip'); }} /></Shell>;
  }
  if (error) {
    return (
      <Shell>
        <div className="loading">
          <div>
            <p>Không tải được dữ liệu. Kiểm tra mạng rồi thử lại.<br /><small>{error}</small></p>
            <button className="btn-primary" style={{ width: 'auto', padding: '0 28px', marginTop: 12 }}
              onClick={() => { track('data_retry'); window.location.reload(); }}>Thử lại</button>
          </div>
        </div>
      </Shell>
    );
  }
  if (!ctx) return <Shell><div className="loading"><div><div className="spinner" />Đang tải dữ liệu…</div></div></Shell>;

  // Lần đầu mở app: chọn thẻ
  if (onboarding) {
    return (
      <Ctx.Provider value={ctx}>
        <Shell>
          <WalletScreen onboarding onDone={() => { setOwnedRaw(owned); setOnboarding(false); window.scrollTo(0, 0); track('onboarding_done', { card_count: owned.length }); }} />
          {renderSheets()}
        </Shell>
      </Ctx.Provider>
    );
  }

  return (
    <Ctx.Provider value={ctx}>
      <Shell>
        {tab === 'search' && <SearchScreen />}
        {tab === 'cards' && <CardsScreen />}
        {tab === 'wallet' && <WalletScreen />}
        {SHOW_MANAGE_TAB && tab === 'manage' && <ManageScreen />}
        <nav className="tabbar glass" role="tablist" aria-label="Điều hướng">
          {TABS.map((t) => (
            <button key={t.id} className="tab" role="tab" aria-selected={tab === t.id} aria-label={t.label}
              onClick={() => { setTab(t.id); window.scrollTo({ top: 0 }); track('tab_view', { tab: t.id }); }}>
              <Icon name={t.icon} /> <span>{t.label}</span>
            </button>
          ))}
        </nav>
        {renderSheets()}
      </Shell>
    </Ctx.Provider>
  );

  function renderSheets() {
    if (!sheets.length) return null;
    const top = sheets[sheets.length - 1];
    const key = top.type === 'merchant' ? `m-${top.key}-${sheets.length}` : `c-${top.product}-${sheets.length}`;
    return (
      <Sheet key={key} onClose={closeAll} onBack={sheets.length > 1 ? back : undefined}
        label={top.type === 'merchant' ? 'Chi tiết cửa hàng' : 'Chi tiết thẻ'}>
        {top.type === 'merchant' ? <MerchantSheet entityKey={top.key} /> : <CardSheet product={top.product} />}
      </Sheet>
    );
  }
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className="sky" />
      <div className="app">{children}</div>
    </>
  );
}
