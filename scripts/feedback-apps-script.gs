/**
 * Nhận góp ý từ app Tra cứu Cashback và ghi vào tab "Feedback".
 *
 * Cài đặt (làm 1 lần):
 * 1. Mở Google Sheet database → Tiện ích mở rộng → Apps Script.
 * 2. Xóa hết code mẫu, dán toàn bộ file này vào, bấm Lưu.
 * 3. Bấm Triển khai → Tùy chọn triển khai mới → loại "Ứng dụng web".
 *    - Thực thi dưới dạng: Tôi
 *    - Người có quyền truy cập: Bất kỳ ai
 * 4. Bấm Triển khai, cấp quyền, rồi sao chép "URL ứng dụng web" (kết thúc bằng /exec)
 *    và dán vào FEEDBACK_URL trong src/config.ts.
 */
const SHEET_NAME = 'Feedback';
const HEADERS = ['Thời gian', 'Nội dung', 'Liên hệ', 'Thẻ trong ví', 'Thiết bị'];

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const message = cut(d.message, 2000);
    if (!message || d.website) return json({ ok: false }); // trống, hoặc ô bẫy chống spam bị điền
    const ss = SpreadsheetApp.getActive();
    const sh = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
    if (sh.getLastRow() === 0) sh.appendRow(HEADERS);
    sh.appendRow([new Date(), message, cut(d.contact, 200), cut(d.cards, 1000), cut(d.device, 300)]);
    return json({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

function doGet() {
  return json({ ok: true, service: 'feedback' });
}

// Cắt độ dài, và thêm dấu ' trước nội dung bắt đầu bằng = + - @ để Sheet không hiểu nhầm thành công thức
function cut(v, n) {
  const s = String(v == null ? '' : v).trim().slice(0, n);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
