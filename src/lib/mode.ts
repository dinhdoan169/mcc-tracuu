// App đang chạy ở chế độ nào: trình duyệt (kiêm trang giới thiệu), app đã cài/iOS, hay khung dùng thử trên máy tính
import { isStandalone, platform } from './pwa';

const q = new URLSearchParams(window.location.search);
/** Đang nằm trong khung điện thoại của trang giới thiệu trên máy tính */
export const isEmbed = q.get('embed') === '1' && window.self !== window.top;
/** Mở bằng trình duyệt thường (không phải app đã cài, không phải app iOS) */
export const isBrowser = !isStandalone() && !isEmbed;
/** Máy tính màn rộng: hiện trang giới thiệu kèm app dùng thử bên phải */
export const isDesktopLanding = isBrowser && platform() === 'desktop' && window.innerWidth >= 1080;
