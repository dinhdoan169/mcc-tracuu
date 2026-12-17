# Tra cứu Cashback

App (PWA, ưu tiên điện thoại): gõ tên cửa hàng **trước khi quẹt**, app cho biết thẻ nào trong ví của bạn hoàn tiền nhiều nhất. Không cần đăng nhập, danh sách thẻ lưu ngay trên máy người dùng.

Có 3 tab:
- **Tra cứu**: tìm cửa hàng, xem thẻ tốt nhất (nếu đồng hạng thì hiện tất cả) và thẻ khác hoàn nhiều hơn.
- **Thẻ**: tra cứu chi tiết một thẻ: danh mục hoàn, hạn mức, loại trừ, cửa hàng được hoàn cao.
- **Ví**: chọn các thẻ đang có và bậc chi tiêu (với thẻ có nhiều bậc như VPBank StepUp).

## Chạy trên máy

Cần cài Node.js 20 trở lên.

```bash
npm install
npm run dev
```

Mở địa chỉ hiện ra (thường là http://localhost:5173).

## Dữ liệu: Google Sheet → `public/data.json`

Toàn bộ dữ liệu nằm trong Google Sheet "Tra cứu thẻ hoàn tiền - Database" (đọc tab **Hướng dẫn** trong Sheet để biết cách điền). App **không** đọc Sheet trực tiếp. Mỗi lần sửa Sheet, chạy lệnh đồng bộ để tạo lại file `public/data.json`:

```bash
npm run sync
```

Lệnh này cần Sheet được chia sẻ **"Bất kỳ ai có đường liên kết đều có thể xem"**. Nếu tài khoản công ty chặn chia sẻ công khai, hãy tạo bản sao Sheet ở Gmail cá nhân rồi sửa `sheetId` trong `scripts/sheet.config.json`. Mã gid của từng tab cũng nằm trong file đó: nếu thêm hay xóa tab thì cập nhật lại.

Không mở được Sheet? Tải các tab về dạng CSV, đặt vào thư mục `data-snapshot/` (tên file trùng tên tab) rồi chạy:

```bash
npm run sync:local
```

Script sẽ cảnh báo nếu có `card_id` hoặc brand không tồn tại.

**Logo ngân hàng** được tải tự động từ [VietQR](https://www.vietqr.io/api-bank) mỗi lần chạy sync, lưu vào `public/banks/`. Script khớp theo tên ngân hàng ở cột `bank` (ví dụ Vietcombank, VPBank). Nếu tên không khớp, script sẽ cảnh báo: khi đó thêm cột `bank_code` vào tab `cards` và điền mã VietQR (ví dụ `VCB`, `STB`, `TCB`, `MB`, `ACB`).

## Đưa lên mạng

```bash
npm run build
```

Thư mục `dist/` là app hoàn chỉnh. Cách đơn giản nhất: kéo thả thư mục `dist/` vào https://app.netlify.com/drop. Hoặc đẩy code lên GitHub rồi nối với Vercel / Netlify (lệnh build: `npm run build`, thư mục xuất: `dist`).

**GitHub Pages (miễn phí, có sẵn trong repo):** file `.github/workflows/deploy.yml` tự build và đăng app mỗi khi đẩy code lên nhánh `main`. Chỉ cần bật một lần: vào repo → Settings → Pages → mục Source chọn **GitHub Actions**. App sẽ có địa chỉ `https://<tên-tài-khoản>.github.io/<tên-repo>/`. Lưu ý: tài khoản GitHub miễn phí chỉ dùng Pages được với repo Public.

**Tên miền riêng:** app đang chạy tại `https://cashback.congcutienich.com`. Cấu hình gồm: bản ghi DNS `CNAME` tên `cashback` trỏ về `dinhdoan169.github.io`, ô Custom domain trong Settings → Pages, và file `public/CNAME`.

**Quy trình cập nhật dữ liệu:** sửa Sheet → `npm run sync` → đẩy code lên GitHub (Pages tự đăng lại); nếu dùng Netlify Drop thì `npm run build` rồi kéo thả lại `dist/`. Người dùng sẽ nhận dữ liệu mới ở lần mở app kế tiếp.

## Cấu trúc code

| File | Vai trò |
|---|---|
| `scripts/sync-data.mjs` | Đọc Sheet, gán brand cho merchant, ghi `public/data.json` |
| `src/lib/engine.ts` | Tính hoàn tiền: loại trừ, chọn mức cao nhất, tối thiểu, hạn mức, gợi ý |
| `src/lib/search.ts` | Tìm cửa hàng (không dấu, theo brand) |
| `src/screens/*` | Các màn hình |
| `src/styles.css` | Màu sắc và giao diện |
