# Đưa app iOS "Tra cứu Cashback" lên App Store

App iOS dùng **Capacitor**: bọc chính giao diện web hiện tại vào một app iPhone thật.

- **Dữ liệu thẻ, tỷ lệ và MCC KHÔNG cần cập nhật app.** Mỗi lần mở, app tải `data.json` mới nhất từ cashback.congcutienich.com. Khi mất mạng, app dùng bản đã lưu.
- **Chỉ khi đổi giao diện hoặc tính năng** mới phải build lại và gửi bản mới lên App Store.

---

## 1. Chuẩn bị trên Mac (làm 1 lần)

1. Cài **Xcode** (bản mới nhất) từ Mac App Store. Mở Xcode một lần để nó cài thêm thành phần.
2. Cài **Node.js 24** từ https://nodejs.org (chọn bản LTS 24).
3. Mở **Terminal**, chạy lần lượt:

```bash
git clone https://github.com/dinhdoan169/mcc-tracuu.git
```

```bash
cd mcc-tracuu
```

```bash
npm ci
```

```bash
npm run ios:sync
```

```bash
npm run ios:open
```

Lệnh cuối mở project trong Xcode. Lần đầu Xcode tải các gói Swift (Capacitor), chờ 1–2 phút.

## 2. Ký app bằng tài khoản Apple Developer

1. Trong Xcode, cột trái bấm **App** (biểu tượng xanh trên cùng), chọn target **App**, tab **Signing & Capabilities**.
2. Tick **Automatically manage signing**.
3. **Team**: chọn tài khoản developer của bạn. Nếu chưa thấy, vào Xcode → Settings → Accounts → bấm "+" để đăng nhập Apple ID.
4. **Bundle Identifier**: `com.congcutienich.cashback`.

## 3. Chạy thử trên iPhone

1. Cắm iPhone vào Mac. Trên iPhone, bật **Cài đặt → Quyền riêng tư & Bảo mật → Chế độ nhà phát triển**.
2. Ở thanh trên cùng của Xcode, chọn iPhone của bạn rồi bấm nút ▶ (Run).
3. Kiểm tra các việc sau:
   - Tra cứu hoạt động.
   - Chọn thẻ rồi tắt hẳn app, mở lại: thẻ vẫn còn.
   - Nút "Chia sẻ kết quả" mở được bảng chia sẻ của iOS.

## 4. Tạo app trên App Store Connect

Vào https://appstoreconnect.apple.com → **Apps** → "+" → **New App**, rồi điền:

- Platform: iOS.
- Name: `Tra cứu Cashback`. Nếu tên bị trùng, thử "Tra cứu Cashback – Thẻ tín dụng".
- Primary language: Vietnamese.
- Bundle ID: `com.congcutienich.cashback`. Nếu chưa có trong danh sách, chạy app một lần ở bước 3 thì Xcode sẽ tự tạo.
- SKU: `cashback-ios`.

### Thông tin cần điền

| Mục | Gợi ý |
|---|---|
| Subtitle | Thẻ nào hoàn tiền nhiều nhất? |
| Category | Finance (phụ: Utilities) |
| Privacy Policy URL | https://cashback.congcutienich.com/privacy.html |
| Support URL | https://cashback.congcutienich.com/ |
| Age rating | Trả lời "No/None" hết, ra 4+ |
| Price | Free |
| Keywords | hoàn tiền,cashback,thẻ tín dụng,MCC,ưu đãi,ngân hàng,credit card |

**Lưu ý:** Apple yêu cầu có cách liên hệ hỗ trợ. Hãy thêm email liên hệ của bạn vào mục "6. Liên hệ" trong `public/privacy.html`.

### App Privacy (nhãn quyền riêng tư)

- "Do you or your third-party partners collect data?" chọn **Yes**.
- Chỉ tick **Usage Data → Product Interaction** (do Google Analytics), với các lựa chọn:
  - Used for: **Analytics**.
  - Linked to user: **No**.
  - Used for tracking: **No**.

### Ảnh chụp màn hình

- Bắt buộc có bộ ảnh **iPhone 6.9"** (1320×2868) hoặc 6.7" (1290×2796). Cần 3–5 ảnh.
- Cách nhanh nhất: chạy app trên Simulator **iPhone 17 Pro Max**, bấm ⌘S để chụp. Ảnh được lưu ra Desktop.
- Nên chụp các màn hình:
  1. Tra cứu một cửa hàng ra thẻ tốt nhất.
  2. Danh sách thẻ.
  3. Ví thẻ của tôi.
  4. Gợi ý thẻ nên mở.
- App chỉ hỗ trợ iPhone (không iPad), nên không cần ảnh iPad.

## 5. Build và gửi lên Apple

1. Trong Xcode, chọn thiết bị **Any iOS Device (arm64)**.
2. Vào menu **Product → Archive**.
3. Xong sẽ mở cửa sổ Organizer: bấm **Distribute App** → **App Store Connect** → **Upload**.
4. Sau khoảng 10–30 phút, bản build hiện trong App Store Connect (tab TestFlight). Bạn có thể cài thử qua TestFlight.
5. Quay lại trang phiên bản 1.0, ở mục **Build** chọn bản vừa upload, rồi bấm **Submit for Review**.

### Ghi chú cho người duyệt (App Review Information → Notes)

> This app helps Vietnamese credit card holders find which of their cards gives the highest cashback at a given merchant, based on banks' public terms. No login is required. The app is not affiliated with any bank and does not process payments or collect card numbers. Card data is updated remotely from our server, so users always see current rates. All selected cards are stored only on the device.

## 6. Khi muốn ra bản mới (đổi giao diện hoặc tính năng)

1. Kéo code mới:

```bash
git pull
```

```bash
npm ci
```

```bash
npm run ios:sync
```

2. Trong Xcode, tăng **Version** (vd 1.1) hoặc **Build** (vd 2) ở tab General, rồi Archive và upload như bước 5.

**Chỉ thêm thẻ hoặc sửa tỷ lệ thì KHÔNG cần làm bước này.** Cứ cập nhật Google Sheet rồi đẩy web như bình thường, app tự lấy dữ liệu mới.

## 7. Nếu bị Apple từ chối

- **Guideline 4.2 (Minimum Functionality)**: Apple hay từ chối app chỉ là "web bọc lại". App này đã có sẵn các điểm khác biệt sau:
  - Dùng được khi offline.
  - Lưu thẻ bằng bộ nhớ native.
  - Rung phản hồi khi chọn thẻ.
  - Bảng chia sẻ native.
  - Splash và status bar riêng.

  Khi trả lời, hãy nêu rõ các điểm trên và nói app có tác dụng thực tế: tra cứu offline ngay tại quầy thanh toán.
- **Guideline 5.1.1**: Kiểm tra link Privacy Policy mở được.
- **Tên có chữ ngân hàng hoặc logo ngân hàng**: nếu bị hỏi, trả lời rằng logo chỉ dùng để nhận diện thẻ và app ghi rõ không liên kết với ngân hàng.
